package com.example.app.controllers.admin;

import com.example.app.dto.PageResponse;
import com.example.app.dto.review.output.ReviewResponse;
import com.example.app.exceptions.ReservationNotFoundException;
import com.example.app.exceptions.ReviewNotFoundException;
import com.example.app.mappers.ReviewMapper;
import com.example.app.models.main.Reservation;
import com.example.app.models.main.Review;
import com.example.app.repos.main.ReservationRepository;
import com.example.app.repos.main.ReviewRepository;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/admin/reviews")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
public class AdminReviewController {

    private final ReviewRepository reviews;
    private final ReservationRepository reservations;

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> listReviews(
        @RequestParam(name = "page", defaultValue = "0") int page,
        @RequestParam(name = "size", defaultValue = "20") int size,
        @RequestParam(name = "reservationId", required = false) UUID reservationId
    ) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Invalid pagination");
        }

        var pageable = PageRequest.of(page, size, Sort.by("id"));
        if (reservationId == null) {
            return PageResponse.from(reviews.findAll(pageable).map(ReviewMapper::toDto));
        }

        Reservation reservation = new Reservation();
        reservation.setId(reservationId);

        Review probe = new Review();
        probe.setReservation(reservation);

        return PageResponse.from(
            reviews.findAll(Example.of(probe), pageable).map(ReviewMapper::toDto)
        );
    }

    @GetMapping("/{reviewId}")
    @Transactional(readOnly = true)
    public ReviewResponse getReview(@PathVariable("reviewId") UUID reviewId) {
        return ReviewMapper.toDto(findReview(reviewId));
    }

    @DeleteMapping("/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteReview(@PathVariable("reviewId") UUID reviewId) {
        UUID reservationId = findReview(reviewId).getReservation().getId();

        reservations.findByIdForUpdate(reservationId)
            .orElseThrow(() -> new ReservationNotFoundException("Reservation not found"));

        Review review = reviews.findByIdAndReservationId(reviewId, reservationId)
            .orElseThrow(() -> new ReviewNotFoundException("Review not found"));

        reviews.delete(review);
    }

    private Review findReview(UUID reviewId) {
        return reviews.findById(reviewId)
            .orElseThrow(() -> new ReviewNotFoundException("Review not found"));
    }
}