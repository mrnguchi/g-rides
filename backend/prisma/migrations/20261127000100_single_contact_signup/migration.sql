ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_has_contact CHECK (email IS NOT NULL OR phone IS NOT NULL);
ALTER TABLE users ADD CONSTRAINT users_verified_contact_present CHECK (
  (email_verified_at IS NULL OR email IS NOT NULL) AND
  (phone_verified_at IS NULL OR phone IS NOT NULL)
);
