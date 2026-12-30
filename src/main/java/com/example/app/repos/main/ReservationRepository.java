package com.example.app.repos.main;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

import com.example.app.dto.ReservationStatus;
import com.example.app.models.main.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface ReservationRepository extends JpaRepository<Reservation,UUID> {

    @Query("""
        select count(r) > 0 from Reservation r
        where r.room = :room and r.endDate >= :today and r.guestCount > :capacity
        and (r.status in (com.example.app.dto.ReservationStatus.REQUESTED,
                          com.example.app.dto.ReservationStatus.APPROVED,
                          com.example.app.dto.ReservationStatus.ACTIVE)
             or (r.status = com.example.app.dto.ReservationStatus.PENDING and r.holdExpiresAt > :now))
        """)
    boolean exceedsCapacity(@Param("room") Room room, @Param("capacity") int capacity,
                            @Param("today") LocalDate today, @Param("now") Instant now);
    
    @Query("""
        select count(r)=0 from Reservation r where r.room=:room
        and r.status not in (com.example.app.dto.ReservationStatus.CANCELED, com.example.app.dto.ReservationStatus.FREE)
        and r.startDate<:endDate and r.endDate>:startDate
        """)
    boolean isRoomAvailableForPeriod(
        @Param("room") Room room,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );
    
    @Query("""
        select count(r)=0 from Reservation r where r.room=:room
        and r.status not in (com.example.app.dto.ReservationStatus.CANCELED, com.example.app.dto.ReservationStatus.FREE)
        and r.startDate<:endDate and r.endDate>:startDate and r.id<>:reservationId
        """)
    boolean isRoomAvailableForPeriodWithReservation(
        @Param("reservationId") UUID id,
        @Param("room") Room room,
        @Param("startDate") LocalDate start,
        @Param("endDate") LocalDate end
    );
    
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id=:id")
    Optional<Reservation> findByIdForUpdate(
        @Param("id") UUID id
    );
    
    @Query("select r from Reservation r where r.user.id=:userId order by r.startDate desc, r.id")
    List<Reservation> findAllUserReservations(
        @Param("userId") UUID userId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Reservation> findAllByStatusInAndEndDateLessThanEqual(
        Collection<ReservationStatus> statuses,
        LocalDate lastDueDate
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Reservation> findAllByStatusAndStartDateBefore(
        ReservationStatus status,
        LocalDate date
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Reservation> findAllByStatusAndStartDateLessThanEqual(
        ReservationStatus status, LocalDate date
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Reservation> findAllByStatusAndHoldExpiresAtLessThanEqual(
        ReservationStatus status, Instant deadline
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Reservation> findAllByRoomAndStatusAndHoldExpiresAtLessThanEqual(
        Room room, ReservationStatus status, Instant deadline
    );
}
