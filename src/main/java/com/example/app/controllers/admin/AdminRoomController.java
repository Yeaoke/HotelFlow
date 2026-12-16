// AdminRoomController.java
package com.example.app.controllers.admin;

import com.example.app.dto.PageResponse;
import com.example.app.dto.room.input.RoomRequest;
import com.example.app.dto.room.output.RoomResponse;
import com.example.app.security.CurrentUser;
import com.example.app.services.RoomService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/admin/rooms")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
public class AdminRoomController {

    private final RoomService roomService;

    @GetMapping
    public PageResponse<RoomResponse> listRooms(
        @RequestParam(name = "page", defaultValue = "0") int page,
        @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        return roomService.search(
            page, size, "id", "asc",
            null, null, null, null, null, null, null, null
        );
    }

    @GetMapping("/{roomId}")
    public RoomResponse getRoom(@PathVariable("roomId") UUID roomId) {
        return roomService.getRoomById(roomId);
    }

    @PostMapping(path = "/createRoom", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse createRoom(
        @Valid @RequestBody RoomRequest request,
        Authentication auth
    ) {
        return roomService.createRoom(request, CurrentUser.id(auth), List.of());
    }

    @PostMapping(path = "/createRoom", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse createRoomWithPhotos(
        @Valid @RequestPart("room") RoomRequest request,
        @RequestPart(name = "photos", required = false) List<MultipartFile> photos,
        Authentication auth
    ) {
        return roomService.createRoom(request, CurrentUser.id(auth), photos == null ? List.of() : photos);
    }

    @PutMapping(path = "/updateRoom", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RoomResponse updateRoom(
        @RequestParam("roomId") UUID roomId,
        @Valid @RequestBody RoomRequest request,
        Authentication auth
    ) {
        return roomService.updateRoom(roomId, request, CurrentUser.id(auth));
    }

    @PutMapping(path = "/updateRoom", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RoomResponse updateRoomWithPhotos(
        @RequestParam("roomId") UUID roomId,
        @Valid @RequestPart("room") RoomRequest request,
        @RequestPart(name = "photos", required = false) List<MultipartFile> photos,
        @RequestParam(name = "removedPhotoIds", required = false) List<UUID> removedPhotoIds,
        Authentication auth
    ) {
        return roomService.updateRoom(
            roomId, request, CurrentUser.id(auth),
            photos == null ? List.of() : photos,
            removedPhotoIds == null ? List.of() : removedPhotoIds
        );
    }

    @DeleteMapping("/{roomId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRoom(
        @PathVariable("roomId") UUID roomId,
        Authentication auth
    ) {
        roomService.deleteRoom(roomId, CurrentUser.id(auth));
    }
}
