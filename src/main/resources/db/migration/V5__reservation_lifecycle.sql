ALTER TABLE reservations DROP CONSTRAINT reservation_status;
ALTER TABLE reservations ADD COLUMN hold_expires_at timestamp(6) with time zone;

-- Existing PENDING rows are submitted requests from before temporary holds.
UPDATE reservations SET status = 'REQUESTED' WHERE status = 'PENDING';

ALTER TABLE reservations ADD CONSTRAINT reservation_status
    CHECK (status IN ('PENDING','REQUESTED','APPROVED','ACTIVE','COMPLETED','CANCELED','FREE'));
ALTER TABLE reservations ADD CONSTRAINT reservation_hold_expiration
    CHECK ((status = 'PENDING') = (hold_expires_at IS NOT NULL));

ALTER TABLE reservations DROP CONSTRAINT no_overlapping_reservations;
ALTER TABLE reservations ADD CONSTRAINT no_overlapping_reservations
    EXCLUDE USING gist (room_id WITH =, daterange(start_date,end_date,'[)') WITH &&)
    WHERE (status NOT IN ('CANCELED','FREE'));

CREATE INDEX reservations_status_hold_expiration ON reservations(status, hold_expires_at);
