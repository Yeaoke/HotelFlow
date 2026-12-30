package com.example.app.services;

import com.example.app.dto.ReservationStatus;
import com.example.app.dto.reservation.input.ReservationRequest;
import com.example.app.dto.reservation.output.ReservationResponse;
import com.example.app.exceptions.*;
import com.example.app.models.main.*;
import com.example.app.repos.main.*;
import com.example.app.security.UserRole.UserRole;
import com.example.app.mappers.ReservationMapper;
import com.example.app.policies.*;
import lombok.RequiredArgsConstructor;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReservationService {

    private static final Duration HOLD_DURATION = Duration.ofMinutes(10);
    private static final List<ReservationStatus> CHECKOUT_STATUSES = List.of(
        ReservationStatus.APPROVED, ReservationStatus.ACTIVE
    );

    private final ReservationRepository reservations;
    private final UserRepository users;
    private final RoomRepository rooms;

    @Transactional
    public ReservationResponse createReservation(
        ReservationRequest dto,
        UUID userId
    ) {
        return create(dto, userId, ReservationStatus.REQUESTED);
    }

    @Transactional
    public ReservationResponse holdRoom(ReservationRequest dto, UUID userId) {
        return create(dto, userId, ReservationStatus.PENDING);
    }

    private ReservationResponse create(ReservationRequest dto, UUID userId, ReservationStatus status) {
        ReservationPolicy.validateDates(dto);

        User user = users.findById(userId).orElseThrow(() -> new UserNotFoundException("User not found"));

        Room room = lockRoom(dto.roomId());
        Instant now = Instant.now();
        releaseExpiredHolds(room, now);

        if (!reservations.isRoomAvailableForPeriod(room, dto.start_date(), dto.end_date())) {
            throw new RoomAlreadyReservedException("Room is already reserved for these dates");
        }

        Reservation reservation = new Reservation();
        
        reservation.setUser(user);
        reservation.setStatus(status);
        if (status == ReservationStatus.PENDING) {
            reservation.setHoldExpiresAt(now.plus(HOLD_DURATION));
        }

        apply(reservation, room, dto);

        return ReservationMapper.toDto(reservations.saveAndFlush(reservation));
    }

    @Transactional
    public ReservationResponse submitHold(UUID id, UUID userId) {
        Reservation reservation = ownedLocked(id, userId);
        switch (reservation.getStatus()) {
            case REQUESTED, APPROVED, ACTIVE, COMPLETED -> {
                return ReservationMapper.toDto(reservation);
            }
            case PENDING -> {
                Instant now = Instant.now();
                if (!reservation.getHoldExpiresAt().isAfter(now)
                    || reservation.getStartDate().isBefore(now.atZone(ReservationPolicy.HOTEL_ZONE).toLocalDate())) {
                    throw new ConflictException("The booking hold has expired");
                }
                reservation.setStatus(ReservationStatus.REQUESTED);
                reservation.setHoldExpiresAt(null);
                return ReservationMapper.toDto(reservations.saveAndFlush(reservation));
            }
            default -> throw new ConflictException("This booking can no longer be submitted");
        }
    }

    @Transactional
    public ReservationResponse updateReservation(
        UUID id,
        ReservationRequest dto,
        UUID userId
    ) {
        ReservationPolicy.validateDates(dto);

        Reservation reservation = ownedLocked(id, userId);

        ReservationPolicy.requireEditable(reservation);

        UUID old = reservation.getRoomId();
        UUID next = dto.roomId();
        boolean unchanged = old.equals(next)
            && reservation.getStartDate().equals(dto.start_date())
            && reservation.getEndDate().equals(dto.end_date())
            && (dto.guestCount() == null || dto.guestCount() == reservation.getGuestCount());
        if (unchanged) {
            return ReservationMapper.toDto(reservation);
        }

        List<UUID> ids = new ArrayList<>(new HashSet<>(List.of(old, next)));

        ids.sort(UUID::compareTo);

        Room target = null;
        for (UUID roomId : ids) {
            Room room = lockRoom(roomId);
            if (roomId.equals(next)) {
                target = room;
            }
        }

        releaseExpiredHolds(target, Instant.now());
        if (!reservations.isRoomAvailableForPeriodWithReservation(id, target, dto.start_date(), dto.end_date())) {
            throw new RoomAlreadyReservedException("Room is already reserved for these dates");
        }

        apply(reservation, target, dto);
        reservation.setStatus(ReservationStatus.REQUESTED);

        return ReservationMapper.toDto(reservations.saveAndFlush(reservation));
    }

    @Transactional
    public ReservationResponse updateReservationStatus(
        UUID id,
        ReservationStatus status,
        UUID userId
    ) {
        User admin = users.findById(userId).orElseThrow(
            () -> new UserNotFoundException("User not found")
        );

        if (admin.getRole() != UserRole.ADMIN) {
            throw new AccessDeniedException("No such access");
        }


        return changeStatus(findLocked(id), status);
    }

    @Transactional(readOnly = true)
    public ReservationResponse getReservationById(
        UUID id,
        UUID userId
    ) {
        Reservation reservation = reservations.findById(id).orElseThrow(() -> new ReservationNotFoundException("Reservation not found"));

        checkOwner(reservation, userId);
        
        return ReservationMapper.toDto(reservation);
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> getAllReservations(
        UUID userId
    ) {
        return reservations.findAllUserReservations(userId).stream().map(ReservationMapper::toDto).toList();
    }

    @Transactional public void deleteReservation(
        UUID id,
        UUID userId
    ) {
        changeStatus(ownedLocked(id, userId), ReservationStatus.CANCELED);
    }

    private Reservation findLocked(UUID id) {
        return reservations.findByIdForUpdate(id)
            .orElseThrow(() -> new ReservationNotFoundException("Reservation not found"));
    }

    @Scheduled(cron = "0 * * * * *", zone = ReservationPolicy.HOTEL_TIME_ZONE)
    @Transactional
    public void updateDueReservationStatuses() {
        updateDueReservationStatuses(ZonedDateTime.now(ReservationPolicy.HOTEL_ZONE));
    }

    void updateDueReservationStatuses(ZonedDateTime hotelTime) {
        LocalDate today = hotelTime.toLocalDate();
        LocalDate lastDueDate = today;

        if (hotelTime.toLocalTime().isBefore(LocalTime.NOON)) {
            lastDueDate = today.minusDays(1);
        }

        var dueReservations = reservations.findAllByStatusInAndEndDateLessThanEqual(
            CHECKOUT_STATUSES, lastDueDate
        );
        for (Reservation reservation : dueReservations) {
            reservation.setStatus(ReservationStatus.COMPLETED);
        }

        for (Reservation reservation : reservations.findAllByStatusAndStartDateLessThanEqual(
            ReservationStatus.APPROVED, today
        )) {
            reservation.setStatus(ReservationStatus.ACTIVE);
        }

        var expiredRequests = reservations.findAllByStatusAndStartDateBefore(
            ReservationStatus.REQUESTED, today
        );
        for (Reservation reservation : expiredRequests) {
            reservation.setStatus(ReservationStatus.CANCELED);
        }

        releaseHolds(reservations.findAllByStatusAndHoldExpiresAtLessThanEqual(
            ReservationStatus.PENDING, hotelTime.toInstant()
        ));
    }

    private ReservationResponse changeStatus(
        Reservation reservation,
        ReservationStatus status
    ) {
        ReservationPolicy.transition(reservation, status);

        if (status == ReservationStatus.APPROVED && reservation.getStatus() != status) {
            Room room = lockRoom(reservation.getRoomId());
            releaseExpiredHolds(room, Instant.now());
            if (!reservations.isRoomAvailableForPeriodWithReservation(
                reservation.getId(), room, reservation.getStartDate(), reservation.getEndDate()
            )) {
                throw new RoomAlreadyReservedException("Room is already reserved");
            }
        }

        if (reservation.getStatus() == ReservationStatus.PENDING && status == ReservationStatus.CANCELED) {
            if (!reservation.getHoldExpiresAt().isAfter(Instant.now())) {
                status = ReservationStatus.FREE;
            }
            reservation.setHoldExpiresAt(null);
        }
        reservation.setStatus(status);
        return ReservationMapper.toDto(reservations.saveAndFlush(reservation));
    }

    private void releaseExpiredHolds(Room room, Instant now) {
        var expired = reservations.findAllByRoomAndStatusAndHoldExpiresAtLessThanEqual(
            room, ReservationStatus.PENDING, now
        );
        if (!expired.isEmpty()) {
            releaseHolds(expired);
            reservations.flush();
        }
    }

    private void releaseHolds(List<Reservation> expired) {
        for (Reservation reservation : expired) {
            reservation.setStatus(ReservationStatus.FREE);
            reservation.setHoldExpiresAt(null);
        }
    }

    private Reservation ownedLocked(
        UUID id,
        UUID userId
    ) {
        Reservation reservation = findLocked(id);

        checkOwner(reservation, userId);

        return reservation;
    }

    private Room lockRoom(
        UUID id
    ) {
        return rooms.findByIdForUpdate(id).orElseThrow(() -> new RoomNotFoundException("Room not found"));
    }

    private void checkOwner(
        Reservation reservation,
        UUID id
    ) {
        if (!reservation.getUserId().equals(id)) {
            throw new AccessDeniedException("Reservation belongs to another user");
        }
    }

    private void apply(
        Reservation reservation,
        Room room,
        ReservationRequest dto
    ) {
        int guestCount = dto.guestCount() == null ? reservation.getGuestCount() : dto.guestCount();
        if (guestCount < 1 || guestCount > room.getCapacity()) {
            throw new IllegalArgumentException("Guest count must be between 1 and the room capacity (" + room.getCapacity() + ")");
        }
        reservation.setGuestCount(guestCount);
        reservation.setRoom(room);
        reservation.setStartDate(dto.start_date());
        reservation.setEndDate(dto.end_date());
        reservation.setPrice(PriceCalculator.calculate(
                                                room.getPrice(),
                                                dto.start_date(),
                                                dto.end_date()
                                            )
                );
    }
}
