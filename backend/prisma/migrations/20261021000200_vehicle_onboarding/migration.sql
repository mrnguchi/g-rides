CREATE TABLE owner_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  registration text NOT NULL,
  details jsonb NOT NULL,
  status text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','pending_verification')),
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id, idempotency_key),
  UNIQUE(owner_id, registration)
);
CREATE INDEX owner_vehicles_owner_created ON owner_vehicles(owner_id, created_at DESC);
CREATE TABLE owner_vehicle_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES owner_vehicles(id) ON DELETE CASCADE,
  slot text NOT NULL CHECK (slot ~ '^photo-[0-9]$' OR slot IN ('registration','insurance','roadworthiness','other')),
  content_hash text NOT NULL,
  public_id text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(vehicle_id, slot)
);
