package com.example.app.services;

import com.example.app.dto.ReservationStatus;
import com.example.app.models.main.Reservation;
import com.example.app.policies.ReservationPolicy;
import com.example.app.repos.main.ReservationRepository;
import com.example.app.repos.main.RoomRepository;
import com.example.app.repos.main.UserRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ReservationScheduleTest {

    private static final LocalDate TODAY = LocalDate.of(2030, 1, 4);
    private static final List<ReservationStatus> CHECKOUT_STATUSES = List.of(
        ReservationStatus.APPROVED, ReservationStatus.ACTIVE
    );
    private final ReservationRepository reservations = mock(ReservationRepository.class);
    private final ReservationService service = new ReservationService(
        reservations, mock(UserRepository.class), mock(RoomRepository.class)
    );

    @Test
    void beforeNoonCompletesOnlyCheckoutDatesThroughYesterday() {
        Reservation overdue = new Reservation();
        overdue.setStatus(ReservationStatus.APPROVED);
        when(reservations.findAllByStatusInAndEndDateLessThanEqual(
            CHECKOUT_STATUSES, TODAY.minusDays(1)
        )).thenReturn(List.of(overdue));

        service.updateDueReservationStatuses(at(LocalTime.of(11, 59)));

        verify(reservations).findAllByStatusInAndEndDateLessThanEqual(
            CHECKOUT_STATUSES, TODAY.minusDays(1)
        );
        assertEquals(ReservationStatus.COMPLETED, overdue.getStatus());
    }

    @Test
    void atNoonCompletesStaysActivatesArrivalsAndReleasesExpiredHolds() {
        Reservation due = new Reservation();
        due.setStatus(ReservationStatus.ACTIVE);
        Reservation expired = new Reservation();
        expired.setStatus(ReservationStatus.REQUESTED);
        Reservation arrival = new Reservation();
        arrival.setStatus(ReservationStatus.APPROVED);
        Reservation hold = new Reservation();
        hold.setStatus(ReservationStatus.PENDING);
        hold.setHoldExpiresAt(at(LocalTime.NOON).toInstant());
        when(reservations.findAllByStatusInAndEndDateLessThanEqual(
            CHECKOUT_STATUSES, TODAY
        )).thenReturn(List.of(due));
        when(reservations.findAllByStatusAndStartDateBefore(
            ReservationStatus.REQUESTED, TODAY
        )).thenReturn(List.of(expired));
        when(reservations.findAllByStatusAndStartDateLessThanEqual(
            ReservationStatus.APPROVED, TODAY
        )).thenReturn(List.of(arrival));
        when(reservations.findAllByStatusAndHoldExpiresAtLessThanEqual(
            ReservationStatus.PENDING, at(LocalTime.NOON).toInstant()
        )).thenReturn(List.of(hold));

        service.updateDueReservationStatuses(at(LocalTime.NOON));

        verify(reservations).findAllByStatusInAndEndDateLessThanEqual(CHECKOUT_STATUSES, TODAY);
        verify(reservations).findAllByStatusAndStartDateBefore(ReservationStatus.REQUESTED, TODAY);
        assertEquals(ReservationStatus.COMPLETED, due.getStatus());
        assertEquals(ReservationStatus.CANCELED, expired.getStatus());
        assertEquals(ReservationStatus.ACTIVE, arrival.getStatus());
        assertEquals(ReservationStatus.FREE, hold.getStatus());
        assertNull(hold.getHoldExpiresAt());
    }

    private ZonedDateTime at(LocalTime time) {
        return ZonedDateTime.of(TODAY, time, ReservationPolicy.HOTEL_ZONE);
    }
}
