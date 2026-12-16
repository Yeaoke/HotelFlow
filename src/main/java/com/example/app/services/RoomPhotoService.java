package com.example.app.services;

import com.example.app.exceptions.ConflictException;
import com.example.app.repos.main.RoomPhotoRepository;
import com.example.app.repos.main.RoomPhotoRepository.PhotoFile;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoomPhotoService {

    private static final int MAX_PHOTOS = 5;
    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000;

    private final RoomPhotoRepository photos;

    public Map<UUID, List<UUID>> listIds(Collection<UUID> roomIds) {
        return photos.listIds(roomIds);
    }

    public Optional<PhotoFile> find(UUID roomId, UUID photoId) {
        return photos.find(roomId, photoId);
    }

    // The calling transaction must hold the room lock or have just inserted the room.
    @Transactional(propagation = Propagation.MANDATORY)
    public List<UUID> update(UUID roomId, List<MultipartFile> files, List<UUID> removedPhotoIds) {
        List<UUID> current = photos.listIds(List.of(roomId)).getOrDefault(roomId, List.of());
        if (files.isEmpty() && removedPhotoIds.isEmpty()) {
            return current;
        }

        var removed = new HashSet<>(removedPhotoIds);
        if (!new HashSet<>(current).containsAll(removed)) {
            throw new ConflictException("The room photos changed. Reload the room before editing photos.");
        }
        if (current.size() - removed.size() + files.size() > MAX_PHOTOS) {
            throw new IllegalArgumentException("A room can have up to " + MAX_PHOTOS + " uploaded photos");
        }

        if (!removed.isEmpty()) {
            photos.delete(roomId, removed);
        }
        for (MultipartFile file : files) {
            photos.insert(roomId, readPhoto(file));
        }
        return photos.listIds(List.of(roomId)).getOrDefault(roomId, List.of());
    }

    private PhotoFile readPhoto(MultipartFile file) {
        if (file.isEmpty() || file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Each photo must be between 1 byte and 5 MB");
        }

        try {
            byte[] bytes = file.getBytes();
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(stream);
                if (!readers.hasNext()) {
                    throw new IllegalArgumentException("Only JPEG and PNG photos are accepted");
                }
                var reader = readers.next();
                try {
                    String mediaType = switch (reader.getFormatName()) {
                        case "JPEG", "jpeg" -> "image/jpeg";
                        case "PNG", "png" -> "image/png";
                        default -> throw new IllegalArgumentException("Only JPEG and PNG photos are accepted");
                    };
                    reader.setInput(stream, true, true);
                    if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS) {
                        throw new IllegalArgumentException("Each photo must be at most 20 megapixels");
                    }
                    reader.read(0).flush();
                    return new PhotoFile(mediaType, bytes);
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("The photo is damaged or could not be read", e);
        }
    }
}
