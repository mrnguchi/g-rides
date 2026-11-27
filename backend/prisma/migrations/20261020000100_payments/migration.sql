-- Obligations are created ONLY by a trusted booking approval service, never by
-- a client-supplied amount. Booking persistence will supply the foreign key later.
CREATE TABLE payment_obligations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id),
  amount integer NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'XAF' CHECK (currency = 'XAF'),
  state text NOT NULL DEFAULT 'due' CHECK (state IN ('due','paid','void')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obligation_id uuid NOT NULL REFERENCES payment_obligations(id),
  idempotency_key uuid NOT NULL,
  phone text NOT NULL CHECK (phone ~ '^2376[0-9]{8}$'),
  method text NOT NULL CHECK (method IN ('MTN','ORANGE')),
  state text NOT NULL DEFAULT 'submitting'
    CHECK (state IN ('submitting','pending','unknown','successful','failed','review')),
  provider_reference text UNIQUE,
  ussd_code text,
  error_code text,
  poll_count integer NOT NULL DEFAULT 0,
  next_poll_at timestamptz DEFAULT now(),
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (obligation_id, idempotency_key)
);
-- Even different idempotency keys / devices / wallets cannot create two charges.
CREATE UNIQUE INDEX payment_one_active ON payment_attempts(obligation_id)
  WHERE state IN ('submitting','pending','unknown','review');
CREATE INDEX payment_poll_due ON payment_attempts(next_poll_at)
  WHERE next_poll_at IS NOT NULL;
CREATE TABLE payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES payment_attempts(id),
  provider_status text NOT NULL,
  source text NOT NULL CHECK (source IN ('poll','callback')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, provider_status)
);
