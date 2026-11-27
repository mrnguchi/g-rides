ALTER TABLE owner_vehicles DROP CONSTRAINT owner_vehicles_status_check;
ALTER TABLE owner_vehicles ADD CONSTRAINT owner_vehicles_status_check
  CHECK (status IN ('uploading', 'pending_verification', 'verified'));
