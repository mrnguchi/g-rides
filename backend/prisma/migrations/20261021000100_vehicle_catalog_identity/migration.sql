-- Existing listings keep their titles until an owner selects a catalogue model.
-- Request snapshots remain unchanged when a listing is edited later.
ALTER TABLE rental_listings
  ADD COLUMN catalog_model_id text,
  ADD COLUMN model_year integer,
  ADD CONSTRAINT rental_listing_catalog_pair CHECK (
    (catalog_model_id IS NULL AND model_year IS NULL) OR
    (catalog_model_id IS NOT NULL AND model_year IS NOT NULL)
  );
