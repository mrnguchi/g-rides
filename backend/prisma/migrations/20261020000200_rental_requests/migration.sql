CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE rental_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  daily_rate integer NOT NULL CHECK (daily_rate BETWEEN 1 AND 10000000),
  deposit integer NOT NULL CHECK (deposit BETWEEN 0 AND 10000000),
  delivery_fee integer CHECK (delivery_fee BETWEEN 0 AND 10000000),
  chauffeur_daily_fee integer CHECK (chauffeur_daily_fee BETWEEN 0 AND 10000000),
  pickup_address text NOT NULL,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  specs jsonb NOT NULL DEFAULT '{}',
  image_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unavailable')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rental_listing_owner ON rental_listings(owner_id,created_at DESC);

CREATE TABLE rental_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES rental_listings(id),
  owner_id uuid NOT NULL REFERENCES users(id),
  renter_id uuid NOT NULL REFERENCES users(id),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  days integer NOT NULL CHECK (days BETWEEN 1 AND 90),
  driving_option text NOT NULL CHECK (driving_option IN ('selfDrive','chauffeur')),
  fulfillment text NOT NULL CHECK (fulfillment IN ('pickup','delivery')),
  handover_address text NOT NULL,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  message text NOT NULL DEFAULT '' CHECK (length(message)<=300),
  listing_snapshot jsonb NOT NULL,
  daily_rate integer NOT NULL CHECK (daily_rate>0),
  rental_amount integer NOT NULL CHECK (rental_amount>0),
  deposit integer NOT NULL CHECK (deposit>=0),
  chauffeur_amount integer NOT NULL CHECK (chauffeur_amount>=0),
  delivery_amount integer NOT NULL CHECK (delivery_amount>=0),
  total integer NOT NULL CHECK (total=rental_amount+deposit+chauffeur_amount+delivery_amount),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','awaiting_payment','confirmed','declined','canceled','expired')),
  response_deadline timestamptz NOT NULL,
  payment_deadline timestamptz,
  decision_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(renter_id,idempotency_key),
  CHECK (owner_id<>renter_id),
  CHECK (rental_amount=daily_rate*days),
  CONSTRAINT rental_no_overlapping_reservations EXCLUDE USING gist
    (listing_id WITH =, tstzrange(starts_at,ends_at,'[)') WITH &&)
    WHERE (status IN ('awaiting_payment','confirmed'))
);
CREATE UNIQUE INDEX rental_one_open_request ON rental_requests(renter_id,listing_id)
  WHERE status IN ('requested','awaiting_payment');
CREATE INDEX rental_owner_inbox ON rental_requests(owner_id,created_at DESC);
CREATE INDEX rental_customer_activity ON rental_requests(renter_id,created_at DESC);
CREATE INDEX rental_expiry ON rental_requests(status,response_deadline,payment_deadline);

ALTER TABLE payment_obligations ADD COLUMN rental_request_id uuid UNIQUE REFERENCES rental_requests(id);
ALTER TABLE payment_obligations ADD COLUMN expires_at timestamptz;

CREATE TABLE app_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES users(id),
  event_key text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  resource_id uuid NOT NULL REFERENCES rental_requests(id),
  workspace text NOT NULL CHECK (workspace IN ('owner','renter')),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(recipient_id,event_key)
);
CREATE INDEX notification_inbox ON app_notifications(recipient_id,created_at DESC);
CREATE TABLE push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  session_id uuid NOT NULL REFERENCES auth_sessions(id),
  token text NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE notification_outbox (
  notification_id uuid PRIMARY KEY REFERENCES app_notifications(id),
  expanded_at timestamptz
);
CREATE TABLE push_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES app_notifications(id),
  device_id uuid NOT NULL REFERENCES push_devices(id),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','ticketed','delivered','failed','skipped')),
  ticket_id text,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(notification_id,device_id)
);
CREATE INDEX push_due ON push_deliveries(state,next_attempt_at);
