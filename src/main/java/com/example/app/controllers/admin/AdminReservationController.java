package com.example.app.controllers.admin;

import com.example.app.dto.PageResponse;
import com.example.app.dto.ReservationStatus;
import com.example.app.dto.reservation.output.ReservationResponse;
import com.example.app.exceptions.ReservationNotFoundException;
import com.example.app.mappers.ReservationMapper;
import com.example.app.models.main.Reservation;
import com.example.app.repos.main.ReservationRepository;
import com.example.app.security.CurrentUser;
import com.example.app.services.ReservationService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/admin/reservations")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
public class AdminReservationController {

    private final ReservationService reservationService;
    private final ReservationRepository reservations;
    private final EntityManager entityManager;

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<ReservationResponse> listReservations(
        @RequestParam(name = "page", defaultValue = "0") int page,
        @RequestParam(name = "size", defaultValue = "20") int size,
        @RequestParam(name = "view", defaultValue = "all") String view,
        @RequestParam(name = "status", required = false) ReservationStatus status,
        @RequestParam(name = "roomId", required = false) UUID roomId,
        @RequestParam(name = "checkIn", required = false)
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
        @RequestParam(name = "checkOut", required = false)
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut
    ) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Invalid pagination");
        }

        PageRequest pageable = PageRequest.of(page, size);
        List<ReservationStatus> visibleStatuses = switch (view) {
            case "all" -> List.of();
            case "active" -> List.of(ReservationStatus.PENDING, ReservationStatus.REQUESTED,
                ReservationStatus.APPROVED, ReservationStatus.ACTIVE);
            case "archive" -> List.of(ReservationStatus.COMPLETED, ReservationStatus.CANCELED,
                ReservationStatus.FREE);
            default -> throw new IllegalArgumentException("Invalid reservation view");
        };

        CriteriaBuilder cb = entityManager.getCriteriaBuilder();

        var query = cb.createQuery(Reservation.class);
        
        var reservation = query.from(Reservation.class);
        
        query.select(reservation)
            .where(filters(cb, reservation, visibleStatuses, status, roomId, checkIn, checkOut))
            .orderBy(cb.asc(reservation.get("startDate")), cb.asc(reservation.get("id")));

        List<ReservationResponse> content = entityManager.createQuery(query)
            .setFirstResult((int) pageable.getOffset())
            .setMaxResults(size)
            .getResultList()
            .stream()
            .map(ReservationMapper::toDto)
            .toList();

        var countQuery = cb.createQuery(Long.class);
        
        var countRoot = countQuery.from(Reservation.class);
        
        countQuery.select(cb.count(countRoot))
            .where(filters(cb, countRoot, visibleStatuses, status, roomId, checkIn, checkOut));

        long total = entityManager.createQuery(countQuery).getSingleResult();
        
        return PageResponse.from(new PageImpl<>(content, pageable, total));
    }

    @GetMapping("/{reservationId}")
    @Transactional(readOnly = true)
    public ReservationResponse getReservation(
        @PathVariable("reservationId") UUID reservationId
    ) {
        return reservations.findById(reservationId)
            .map(ReservationMapper::toDto)
            .orElseThrow(() -> new ReservationNotFoundException("Reservation not found"));
    }

    @PostMapping("/updateReservationStatus")
    public ReservationResponse updateReservationStatus(
        @RequestParam("reservationId") UUID reservationId,
        @RequestParam("status") ReservationStatus status,
        Authentication auth
    ) {
        return reservationService.updateReservationStatus(
            reservationId, status, CurrentUser.id(auth)
        );
    }

    private static Predicate[] filters(
        CriteriaBuilder cb,
        Root<Reservation> reservation,
        List<ReservationStatus> visibleStatuses,
        ReservationStatus status,
        UUID roomId,
        LocalDate checkIn,
        LocalDate checkOut
    ) {
        List<Predicate> filters = new ArrayList<>();
        if (!visibleStatuses.isEmpty()) {
            filters.add(reservation.get("status").in(visibleStatuses));
        }
        if (status != null) {
            filters.add(cb.equal(reservation.get("status"), status));
        }
        if (roomId != null) {
            filters.add(cb.equal(reservation.get("room").get("id"), roomId));
        }
        if (checkIn != null) {
            filters.add(cb.equal(reservation.get("startDate"), checkIn));
        }
        if (checkOut != null) {
            filters.add(cb.equal(reservation.get("endDate"), checkOut));
        }
        return filters.toArray(Predicate[]::new);
    }
}
