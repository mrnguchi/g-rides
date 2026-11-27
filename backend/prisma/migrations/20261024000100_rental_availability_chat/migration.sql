-- Physical return releases the reserved dates; scheduled end alone does not return a car.
ALTER TABLE rental_requests ADD COLUMN reservation_released boolean NOT NULL DEFAULT false;
UPDATE rental_requests r SET reservation_released=true FROM rental_handovers h
WHERE h.rental_id=r.id AND h.phase='completed';
ALTER TABLE rental_requests DROP CONSTRAINT rental_no_overlapping_reservations;
ALTER TABLE rental_requests ADD CONSTRAINT rental_no_overlapping_reservations EXCLUDE USING gist
  (listing_id WITH =, tstzrange(starts_at,ends_at,'[)') WITH &&)
  WHERE (status IN ('awaiting_payment','confirmed') AND NOT reservation_released);

CREATE FUNCTION rental_availability(vehicle_id uuid) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM rental_requests r JOIN rental_handovers h ON h.rental_id=r.id
      WHERE r.listing_id=vehicle_id AND r.status='confirmed' AND h.phase IN ('active','return_pending','disputed')) THEN 'rented'
    WHEN EXISTS (SELECT 1 FROM rental_requests r WHERE r.listing_id=vehicle_id
      AND r.status IN ('awaiting_payment','confirmed') AND NOT r.reservation_released
      AND r.starts_at<=now() AND r.ends_at>now()) THEN 'reserved'
    WHEN EXISTS (SELECT 1 FROM rental_listings l JOIN users u ON u.id=l.owner_id
      JOIN user_roles ur ON ur.user_id=u.id AND ur.role='owner' AND ur.status='active'
      WHERE l.id=vehicle_id AND l.status='published' AND u.status='active') THEN 'available'
    ELSE 'unavailable' END
$$;

CREATE TABLE rental_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rental_id uuid NOT NULL REFERENCES rental_requests(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id),
  client_id uuid NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(rental_id,sender_id,client_id)
);
CREATE INDEX rental_messages_history ON rental_messages(rental_id,created_at,id);
