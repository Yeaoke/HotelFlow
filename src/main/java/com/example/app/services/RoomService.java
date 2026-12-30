package com.example.app.services;

import com.example.app.dto.room.input.RoomRequest;
import com.example.app.dto.room.output.RoomResponse;
import com.example.app.dto.PageResponse;
import com.example.app.dto.ReservationStatus;
import com.example.app.models.main.*;
import com.example.app.repos.main.*;
import com.example.app.security.UserRole.UserRole;
import com.example.app.exceptions.*;
import com.example.app.mappers.RoomMapper;
import com.example.app.policies.ReservationPolicy;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Log4j2
public class RoomService {

    private final RoomRepository rooms;
    private final UserRepository users;
    private final ReservationRepository reservations;
    private final RoomPhotoService roomPhotos;

    @Transactional
    public RoomResponse createRoom(
        RoomRequest dto,
        UUID userId,
        List<MultipartFile> photos
    ) {
        Room room = new Room();
        room.setOwner(requireAdmin(userId));
        RoomMapper.apply(room, dto);
        Room saved = rooms.saveAndFlush(room);
        return RoomMapper.toDto(saved, roomPhotos.update(saved.getId(), photos, List.of()));
    }

    @Transactional
    public RoomResponse updateRoom(
        UUID roomId,
        RoomRequest dto,
        UUID userId
    ) {
        return updateRoom(roomId, dto, userId, List.of(), List.of());
    }

    @Transactional
    public RoomResponse updateRoom(
        UUID roomId,
        RoomRequest dto,
        UUID userId,
        List<MultipartFile> photos,
        List<UUID> removedPhotoIds
    ) {
        requireAdmin(userId);

        Room room = findRoomForUpdate(roomId);
        Instant now = Instant.now();
        if (dto.capacity() != null && dto.capacity() < room.getCapacity()
            && reservations.exceedsCapacity(room, dto.capacity(), now.atZone(ReservationPolicy.HOTEL_ZONE).toLocalDate(), now)) {
            throw new ConflictException("The new capacity is below the guest count of an active reservation");
        }
        RoomMapper.apply(room, dto);
        Room saved = rooms.saveAndFlush(room);
        return RoomMapper.toDto(saved, roomPhotos.update(roomId, photos, removedPhotoIds));
    }

    @Transactional(readOnly = true)
    public RoomResponse getRoomById(
        UUID id
    ) {
        Room room = rooms.findById(id).orElseThrow(() -> new RoomNotFoundException("Room not found"));
        return RoomMapper.toDto(room, roomPhotos.listIds(List.of(id)).getOrDefault(id, List.of()));
    }

    @Transactional
    public void deleteRoom(
        UUID roomId,
        UUID userId
    ) {
        requireAdmin(userId);

        rooms.delete(findRoomForUpdate(roomId));
        rooms.flush();
    }

    private Room findRoomForUpdate(UUID id) {
        return rooms.findByIdForUpdate(id)
            .orElseThrow(() -> new RoomNotFoundException("Room not found"));
    }

    private User requireAdmin(UUID userId) {
        User user = users.findById(userId)
            .orElseThrow(() -> new UserNotFoundException("User not found"));

        if (user.getRole() != UserRole.ADMIN) {
            throw new AccessDeniedException("Administrator role required");
        }

        return user;
    }

    @Transactional(readOnly = true)
    public PageResponse<RoomResponse> search(
        int page,
        int size,
        String sort,
        String direction,
        String homeType,
        String address,
        Long minPrice,
        Long maxPrice,
        Boolean internet,
        LocalDate start,
        LocalDate end,
        Integer guests
    ) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE
            || !Set.of("id", "price", "address", "homeType").contains(sort)) {
            throw new IllegalArgumentException("Invalid pagination or sort");
        }

        if (!Set.of("asc","desc").contains(direction.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Sort direction must be asc or desc");
        }

        if ((minPrice != null && minPrice < 0) || (maxPrice != null && maxPrice < 0) || (minPrice != null && maxPrice != null && minPrice > maxPrice)) {
            throw new IllegalArgumentException("Invalid price range");
        }
        if (guests != null && guests < 1) {
            throw new IllegalArgumentException("Guest count must be positive");
        }

        if ((start == null) != (end == null) || (start != null && (
            start.isBefore(LocalDate.now(ReservationPolicy.HOTEL_ZONE)) || !start.isBefore(end)
                || ChronoUnit.DAYS.between(start, end) > 30))) {
            throw new IllegalArgumentException("Supply dates for a stay of 1 to 30 nights starting today or later");
        }

        Instant now = Instant.now();
        Specification<Room> filter = (root,query,cb) -> {
            List<Predicate> p = new ArrayList<>();

            if (homeType != null) {
                p.add(cb.equal(root.get("homeType"), homeType));
            }
            if (guests != null) {
                p.add(cb.ge(root.get("capacity"), guests));
            }
            if (address != null) {
                p.add(cb.like(cb.lower(root.get("address")), "%" + address.toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%", '\\'));
            }
            if (minPrice != null) {
                p.add(cb.ge(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                p.add(cb.le(root.get("price"), maxPrice));
            }
            if (internet != null) {
                p.add(cb.equal(root.get("hasInternet"), internet));
            }

            if (start != null) {
                var occupied = query.subquery(UUID.class);

                var r = occupied.from(Reservation.class);

                occupied.select(r.get("id")).where(
                    cb.equal(r.get("room"), root),
                    cb.not(r.get("status").in(ReservationStatus.CANCELED, ReservationStatus.FREE)),
                    cb.or(
                        cb.notEqual(r.get("status"), ReservationStatus.PENDING),
                        cb.greaterThan(r.<Instant>get("holdExpiresAt"), now)
                    ),
                    cb.lessThan(r.get("startDate"), end),
                    cb.greaterThan(r.get("endDate"), start)
                );

                p.add(cb.not(cb.exists(occupied)));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
        Sort ordering=Sort.by(Sort.Direction.fromString(direction),sort);

        if (!sort.equals("id")) {
            ordering = ordering.and(Sort.by("id"));
        }

        Page<Room> result = rooms.findAll(filter, PageRequest.of(page, size, ordering));
        var photoIds = roomPhotos.listIds(result.getContent().stream().map(Room::getId).toList());
        return PageResponse.from(result.map(room -> RoomMapper.toDto(room, photoIds.getOrDefault(room.getId(), List.of()))));
    }
}
