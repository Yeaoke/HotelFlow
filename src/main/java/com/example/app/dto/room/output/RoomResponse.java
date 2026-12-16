package com.example.app.dto.room.output;

import java.util.List;
import java.util.UUID;

public record RoomResponse(
    UUID id,

    String homeType,

    String address,

    Boolean hasTV,

    Boolean hasInternet,

    Boolean hasKitchen,

    Boolean hasAirCon,

    Boolean hasWifi,

    Long price,

    Double latitude,

    Double longitude,
    int capacity,
    String imageUrl,
    List<Photo> photos
) {
    public record Photo(UUID id, String url) {}
}
