ALTER TABLE rooms
    ADD COLUMN capacity integer NOT NULL DEFAULT 1,
    ADD COLUMN image_url varchar(512),
    ADD CONSTRAINT room_capacity_positive CHECK (capacity > 0);

ALTER TABLE reservations
    ADD COLUMN guest_count integer NOT NULL DEFAULT 1,
    ADD CONSTRAINT reservation_guest_count_positive CHECK (guest_count > 0);
