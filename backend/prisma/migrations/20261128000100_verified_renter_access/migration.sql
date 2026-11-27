-- Verified users can rent while owner/driver approval is pending.
-- Do not reactivate suspended/rejected renter memberships or inactive accounts.
INSERT INTO user_roles (user_id, role, status, granted_at)
SELECT id, 'renter', 'active', now()
FROM users
WHERE status = 'active'
  AND (email_verified_at IS NOT NULL OR phone_verified_at IS NOT NULL)
ON CONFLICT (user_id, role) DO NOTHING;

UPDATE user_roles AS membership
SET status = 'active', granted_at = now(), updated_at = now()
FROM users AS account
WHERE membership.user_id = account.id
  AND membership.role = 'renter'
  AND membership.status = 'pending'
  AND account.status = 'active'
  AND (account.email_verified_at IS NOT NULL OR account.phone_verified_at IS NOT NULL);
