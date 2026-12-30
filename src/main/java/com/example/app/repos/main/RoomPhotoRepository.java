package com.example.app.repos.main;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class RoomPhotoRepository {

    private final JdbcClient jdbc;

    public record PhotoFile(String mediaType, byte[] contents) {}

    public Map<UUID, List<UUID>> listIds(Collection<UUID> roomIds) {
        if (roomIds.isEmpty()) {
            return Map.of();
        }

        Map<UUID, List<UUID>> ids = new HashMap<>();
        jdbc.sql("""
                SELECT room_id, id FROM room_photos
                WHERE room_id IN (:rooms)
                ORDER BY display_order
                """)
            .param("rooms", roomIds)
            .query(rs -> {
                UUID roomId = rs.getObject("room_id", UUID.class);
                ids.computeIfAbsent(roomId, ignored -> new ArrayList<>()).add(rs.getObject("id", UUID.class));
            });
        return ids;
    }

    public Optional<PhotoFile> find(UUID roomId, UUID photoId) {
        return jdbc.sql("SELECT media_type, contents FROM room_photos WHERE room_id = :room AND id = :id")
            .param("room", roomId)
            .param("id", photoId)
            .query((rs, row) -> new PhotoFile(rs.getString("media_type"), rs.getBytes("contents")))
            .optional();
    }

    public void insert(UUID roomId, PhotoFile photo) {
        jdbc.sql("INSERT INTO room_photos (id, room_id, media_type, contents) VALUES (:id, :room, :type, :contents)")
            .param("id", UUID.randomUUID())
            .param("room", roomId)
            .param("type", photo.mediaType())
            .param("contents", photo.contents())
            .update();
    }

    public void delete(UUID roomId, Collection<UUID> photoIds) {
        jdbc.sql("DELETE FROM room_photos WHERE room_id = :room AND id IN (:photos)")
            .param("room", roomId)
            .param("photos", photoIds)
            .update();
    }
}
