CREATE TABLE room_photos (
    id uuid PRIMARY KEY,
    room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    display_order bigint GENERATED ALWAYS AS IDENTITY,
    media_type varchar(16) NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png')),
    contents bytea NOT NULL CHECK (octet_length(contents) BETWEEN 1 AND 5242880)
);
CREATE INDEX room_photos_room_order ON room_photos(room_id, display_order);
