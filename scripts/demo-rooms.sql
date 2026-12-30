\set ON_ERROR_STOP on

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE role = 'ADMIN' AND is_verified) THEN
        RAISE EXCEPTION 'Create a verified HotelFlow administrator before loading demo rooms';
    END IF;
END $$;

WITH owner_account AS (
    SELECT id
    FROM users
    WHERE role = 'ADMIN' AND is_verified
    ORDER BY id
    LIMIT 1
),
demo_room(id, category, label, price, capacity, image_url) AS (
    VALUES
        ('f0719ae1-71d3-4a46-8010-04335adf0101'::uuid, 'Стандарт', 'Демо 101 · одноместный', 3100, 1, '/room-images/demo-single.jpg'),
        ('f0719ae1-71d3-4a46-8010-04335adf0201'::uuid, 'Комфорт', 'Демо 201 · двуспальная кровать', 4600, 2, '/room-images/demo-double.jpg'),
        ('f0719ae1-71d3-4a46-8010-04335adf0202'::uuid, 'Комфорт', 'Демо 202 · две отдельные кровати', 4700, 2, '/room-images/demo-twin.jpg'),
        ('f0719ae1-71d3-4a46-8010-04335adf0301'::uuid, 'Семейный', 'Демо 301 · семейный', 6600, 4, '/room-images/demo-family.jpg'),
        ('f0719ae1-71d3-4a46-8010-04335adf0401'::uuid, 'Люкс', 'Демо 401 · люкс с зоной отдыха', 8900, 2, '/room-images/demo-suite.jpg')
)
INSERT INTO rooms (
    id, owner_id, home_type, address, price, capacity, image_url,
    has_tv, has_internet, has_kitchen, has_air_con, has_wifi, latitude, longitude
)
SELECT
    demo_room.id, owner_account.id, demo_room.category, demo_room.label,
    demo_room.price, demo_room.capacity, demo_room.image_url,
    true, true, false, true, true, 55.7558, 37.6176
FROM demo_room
CROSS JOIN owner_account
ON CONFLICT (id) DO NOTHING;

COMMIT;
