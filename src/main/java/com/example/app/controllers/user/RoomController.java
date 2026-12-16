package com.example.app.controllers.user;

import com.example.app.dto.room.input.RoomRequest;
import com.example.app.dto.room.output.RoomResponse;
import com.example.app.dto.PageResponse;
import com.example.app.services.RoomPhotoService;
import com.example.app.services.RoomService;
import com.example.app.security.CurrentUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.format.annotation.DateTimeFormat;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/rooms")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
public class RoomController {

    private final RoomService service;
    private final RoomPhotoService photos;

    @GetMapping
    public PageResponse<RoomResponse> search(
        @RequestParam(defaultValue="0") int page,
        @RequestParam(defaultValue="20") int size,
        @RequestParam(defaultValue="price") String sort,
        @RequestParam(defaultValue="asc") String direction,
        @RequestParam(required=false) String homeType,
        @RequestParam(required=false) String address,
        @RequestParam(required=false) Long minPrice,
        @RequestParam(required=false) Long maxPrice,
        @RequestParam(required=false) Boolean internet,
        @RequestParam(required=false)
        @DateTimeFormat(iso=DateTimeFormat.ISO.DATE)
        LocalDate start,
        @RequestParam(required=false)
        @DateTimeFormat(iso=DateTimeFormat.ISO.DATE)
        LocalDate end,
        @RequestParam(required=false) Integer guests
    ) {
        return service.search(page,
            size,
            sort,
            direction,
            homeType,
            address,
            minPrice,
            maxPrice,
            internet,
            start,
            end,
            guests
        );
    }

    @GetMapping("/{id}")
    public RoomResponse get(
        @PathVariable UUID id
    ) {
        return service.getRoomById(id);
    }

    @GetMapping("/{roomId}/photos/{photoId}")
    public ResponseEntity<byte[]> getPhoto(
        @PathVariable UUID roomId,
        @PathVariable UUID photoId
    ) {
        var photo = photos.find(roomId, photoId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room photo not found"));
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(photo.mediaType()))
            .cacheControl(CacheControl.noCache())
            .body(photo.contents());
    }

    @PutMapping("/{id}")
    public RoomResponse update(
        @PathVariable UUID id,
        @Valid @RequestBody RoomRequest dto,
        Authentication auth
    ) {
        return service.updateRoom(id, dto, CurrentUser.id(auth));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
        @PathVariable UUID id,
        Authentication auth
    ) {
        service.deleteRoom(id, CurrentUser.id(auth));
    }
}
