-- Payment/reservation status stays separate from physical handover progress.
CREATE TABLE rental_handovers (
  rental_id uuid PRIMARY KEY REFERENCES rental_requests(id),
  phase text NOT NULL CHECK (phase IN ('awaiting_handover','active','return_pending','disputed','completed')),
  owner_handover_at timestamptz,
  renter_handover_at timestamptz,
  started_at timestamptz,
  owner_return_at timestamptz,
  renter_return_at timestamptz,
  completed_at timestamptz,
  problem text,
  reported_at timestamptz,
  receipt jsonb,
  CHECK (started_at IS NULL OR (owner_handover_at IS NOT NULL AND renter_handover_at IS NOT NULL)),
  CHECK (phase <> 'completed' OR (owner_return_at IS NOT NULL AND renter_return_at IS NOT NULL AND completed_at IS NOT NULL AND receipt IS NOT NULL)),
  CHECK (phase <> 'disputed' OR (problem IS NOT NULL AND reported_at IS NOT NULL))
);
