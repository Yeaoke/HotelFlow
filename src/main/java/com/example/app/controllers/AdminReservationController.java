package com.example.app.controllers;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.app.dto.reservation.input.ReservationRequest;
import com.example.app.dto.reservation.output.ReservationResponse;
import com.example.app.dto.room.input.RoomRequest;
import com.example.app.dto.room.output.RoomResponse;
import com.example.app.security.CurrentUser;
import com.example.app.services.ReservationService;
import com.example.app.services.RoomService;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;


@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@SecurityRequirement(name="Bearer Authentication")
public class AdminReservationController {
    
    private final ReservationService reservationService;
    private final RoomService roomService;

    @PostMapping("/createRoom")
    public RoomResponse createRoom(
        @Valid @RequestBody RoomRequest room,
        Authentication auth
    ) {
        var result = roomService.createRoom(room, CurrentUser.id(auth));
        
        return result;
    }

    @PostMapping("/approveReservation")
    public ReservationResponse createReservation(
        @Valid @RequestBody ReservationRequest reservation,
        Authentication auth
    ) {
        var result = reservationService.createReservation(reservation, CurrentUser.id(auth));

        return result;
    }
    

}
