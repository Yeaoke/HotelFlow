package com.example.app.services;

import com.example.app.dto.ReservationStatus;
import com.example.app.dto.reservation.input.ReservationRequest;
import com.example.app.exceptions.ConflictException;
import com.example.app.exceptions.RoomAlreadyReservedException;
import com.example.app.models.main.Reservation;
import com.example.app.models.main.Room;
import com.example.app.models.main.User;
import com.example.app.policies.ReservationPolicy;
import com.example.app.repos.main.ReservationRepository;
import com.example.app.repos.main.RoomRepository;
import com.example.app.repos.main.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ReservationHoldTest {

    private final ReservationRepository reservations = mock(ReservationRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final RoomRepository rooms = mock(RoomRepository.class);
    private final ReservationService service = new ReservationService(reservations, users, rooms);
    private final User guest = new User();
    private final User otherGuest = new User();
    private final Room room = new Room();
    private final LocalDate checkIn = LocalDate.now(ReservationPolicy.HOTEL_ZONE).plusDays(2);

    @BeforeEach
    void setUp() {
        guest.setId(UUID.randomUUID());
        otherGuest.setId(UUID.randomUUID());
        room.setId(UUID.randomUUID());
        room.setPrice(2_000L);
        when(users.findById(guest.getId())).thenReturn(Optional.of(guest));
        when(users.findById(otherGuest.getId())).thenReturn(Optional.of(otherGuest));
        when(rooms.findByIdForUpdate(room.getId())).thenReturn(Optional.of(room));
        when(reservations.saveAndFlush(any(Reservation.class))).thenAnswer(invocation -> {
            Reservation reservation = invocation.getArgument(0);
            if (reservation.getId() == null) reservation.setId(UUID.randomUUID());
            return reservation;
        });
    }

    @Test
    void holdSetsDeadlineAndRejectsAnOverlappingGuest() {
        when(reservations.isRoomAvailableForPeriod(room, checkIn, checkIn.plusDays(2)))
            .thenReturn(true, false);

        var hold = service.holdRoom(request(), guest.getId());

        assertEquals(ReservationStatus.PENDING, hold.status());
        assertTrue(hold.holdExpiresAt().isAfter(Instant.now()));
        assertThrows(RoomAlreadyReservedException.class, () -> service.holdRoom(request(), otherGuest.getId()));
        verify(reservations).saveAndFlush(any(Reservation.class));
    }

    @Test
    void expiredHoldIsReleasedBeforeCheckingAvailability() {
        Reservation expired = storedHold(Instant.now().minusSeconds(1));
        when(reservations.findAllByRoomAndStatusAndHoldExpiresAtLessThanEqual(
            eq(room), eq(ReservationStatus.PENDING), any(Instant.class)
        )).thenReturn(List.of(expired));
        when(reservations.isRoomAvailableForPeriod(room, checkIn, checkIn.plusDays(2))).thenReturn(true);

        var hold = service.holdRoom(request(), otherGuest.getId());

        assertEquals(ReservationStatus.FREE, expired.getStatus());
        assertNull(expired.getHoldExpiresAt());
        assertEquals(otherGuest.getId(), hold.userId());
        var order = inOrder(reservations);
        order.verify(reservations).flush();
        order.verify(reservations).isRoomAvailableForPeriod(room, checkIn, checkIn.plusDays(2));
    }

    @Test
    void movingReservationReleasesExpiredHoldBeforeAvailabilityCheck() {
        var booking = storedHold(Instant.now().plusSeconds(60));
        booking.setStatus(ReservationStatus.REQUESTED);
        booking.setHoldExpiresAt(null);
        booking.setStartDate(checkIn.plusDays(3));
        booking.setEndDate(checkIn.plusDays(5));
        var expired = storedHold(Instant.now().minusSeconds(1));
        when(reservations.findAllByRoomAndStatusAndHoldExpiresAtLessThanEqual(
            eq(room), eq(ReservationStatus.PENDING), any(Instant.class)
        )).thenReturn(List.of(expired));
        when(reservations.isRoomAvailableForPeriodWithReservation(
            booking.getId(), room, checkIn, checkIn.plusDays(2)
        )).thenReturn(true);

        var moved = service.updateReservation(booking.getId(), request(), guest.getId());

        assertEquals(checkIn, moved.startDate());
        assertEquals(ReservationStatus.FREE, expired.getStatus());
        var order = inOrder(reservations);
        order.verify(reservations).flush();
        order.verify(reservations).isRoomAvailableForPeriodWithReservation(
            booking.getId(), room, checkIn, checkIn.plusDays(2));
    }

    @Test
    void onlyOwnerCanSubmitAndRetryAnUnexpiredHold() {
        Reservation hold = storedHold(Instant.now().plusSeconds(60));

        assertThrows(AccessDeniedException.class, () -> service.submitHold(hold.getId(), otherGuest.getId()));
        assertEquals(ReservationStatus.REQUESTED, service.submitHold(hold.getId(), guest.getId()).status());
        assertEquals(ReservationStatus.REQUESTED, service.submitHold(hold.getId(), guest.getId()).status());
        assertNull(hold.getHoldExpiresAt());
        verify(reservations).saveAndFlush(hold);
    }

    @Test
    void expiredHoldCannotBeSubmitted() {
        Reservation hold = storedHold(Instant.now().minusSeconds(1));

        assertThrows(ConflictException.class, () -> service.submitHold(hold.getId(), guest.getId()));
        verify(reservations, never()).saveAndFlush(any(Reservation.class));
    }

    @Test
    void holdStoresGuestCountAndRejectsGroupsAboveCapacity() {
        room.setCapacity(2);
        when(reservations.isRoomAvailableForPeriod(room, checkIn, checkIn.plusDays(2)))
            .thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.holdRoom(
            new ReservationRequest(room.getId(), checkIn, checkIn.plusDays(2), 3), guest.getId()
        ));
        var hold = service.holdRoom(
            new ReservationRequest(room.getId(), checkIn, checkIn.plusDays(2), 2), guest.getId()
        );

        assertEquals(2, hold.guestCount());
        verify(reservations).saveAndFlush(any(Reservation.class));
    }

    private ReservationRequest request() {
        return new ReservationRequest(room.getId(), checkIn, checkIn.plusDays(2), 1);
    }

    private Reservation storedHold(Instant deadline) {
        var reservation = new Reservation();
        reservation.setId(UUID.randomUUID());
        reservation.setUser(guest);
        reservation.setRoom(room);
        reservation.setStartDate(checkIn);
        reservation.setEndDate(checkIn.plusDays(2));
        reservation.setStatus(ReservationStatus.PENDING);
        reservation.setHoldExpiresAt(deadline);
        when(reservations.findByIdForUpdate(reservation.getId())).thenReturn(Optional.of(reservation));
        return reservation;
    }
}
