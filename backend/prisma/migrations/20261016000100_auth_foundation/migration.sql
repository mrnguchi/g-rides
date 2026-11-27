BEGIN;

CREATE TYPE account_status AS ENUM ('pending_verification', 'active', 'suspended', 'closed');
CREATE TYPE user_role AS ENUM ('renter', 'owner', 'driver');
CREATE TYPE role_status AS ENUM ('pending', 'active', 'suspended');
CREATE TYPE verification_channel AS ENUM ('email', 'phone');
CREATE TYPE verification_purpose AS ENUM ('signup', 'verify_contact', 'password_reset');
CREATE TYPE identity_provider AS ENUM ('google', 'apple', 'facebook');

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    email_verified_at TIMESTAMPTZ,
    phone_verified_at TIMESTAMPTZ,
    status account_status NOT NULL DEFAULT 'pending_verification',
    registration_expires_at TIMESTAMPTZ DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours'),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT users_name_not_blank CHECK (length(btrim(full_name)) > 0),
    CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254 AND position('@' IN email) > 1),
    CONSTRAINT users_phone_e164 CHECK (phone ~ '^\+[1-9][0-9]{1,14}$'),
    CONSTRAINT users_active_verified CHECK (status <> 'active' OR email_verified_at IS NOT NULL OR phone_verified_at IS NOT NULL),
    CONSTRAINT users_pending_expires CHECK (status <> 'pending_verification' OR registration_expires_at IS NOT NULL)
);

CREATE INDEX users_pending_expiry_idx ON users (status, registration_expires_at);

CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    role user_role NOT NULL,
    status role_status NOT NULL DEFAULT 'pending',
    granted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role),
    CONSTRAINT user_roles_active_granted CHECK (status <> 'active' OR granted_at IS NOT NULL)
);

CREATE TABLE password_credentials (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
    password_hash TEXT NOT NULL,
    password_changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT password_credentials_hash_not_blank CHECK (length(btrim(password_hash)) > 0)
);

-- Provider subject is the identity key; matching email addresses never link accounts automatically.
CREATE TABLE auth_identities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    provider identity_provider NOT NULL,
    provider_subject TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (provider, provider_subject),
    UNIQUE (user_id, provider),
    CONSTRAINT auth_identities_subject_not_blank CHECK (length(btrim(provider_subject)) > 0)
);

CREATE TABLE auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    CONSTRAINT auth_sessions_expiry CHECK (expires_at > created_at)
);

CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id, revoked_at);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at);

-- Retain consumed tokens until session expiry so reuse can revoke the whole session.
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    CONSTRAINT refresh_tokens_hash CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT refresh_tokens_expiry CHECK (expires_at > created_at)
);

CREATE INDEX refresh_tokens_session_idx ON refresh_tokens (session_id);
CREATE INDEX refresh_tokens_expiry_idx ON refresh_tokens (expires_at);

CREATE TABLE verification_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    channel verification_channel NOT NULL,
    purpose verification_purpose NOT NULL,
    destination TEXT NOT NULL,
    code_digest TEXT NOT NULL,
    digest_key_id TEXT NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    consumed_at TIMESTAMPTZ,
    invalidated_at TIMESTAMPTZ,
    CONSTRAINT verification_challenges_digest CHECK (code_digest ~ '^[0-9a-f]{64}$' AND length(btrim(digest_key_id)) > 0),
    CONSTRAINT verification_challenges_attempts CHECK (max_attempts > 0 AND attempt_count BETWEEN 0 AND max_attempts),
    CONSTRAINT verification_challenges_expiry CHECK (expires_at > created_at),
    CONSTRAINT verification_challenges_destination CHECK (
      (channel = 'phone' AND destination ~ '^\+[1-9][0-9]{1,14}$') OR
      (channel = 'email' AND destination = lower(btrim(destination)) AND length(destination) BETWEEN 3 AND 254 AND position('@' IN destination) > 1)
    )
);

CREATE INDEX verification_challenges_user_idx ON verification_challenges (user_id, purpose, channel, created_at);
CREATE INDEX verification_challenges_destination_idx ON verification_challenges (destination, purpose, created_at);
CREATE INDEX verification_challenges_expiry_idx ON verification_challenges (expires_at);

-- Keep timestamps correct for both Prisma writes and SQL run through DBeaver.
CREATE FUNCTION set_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER user_roles_updated_at BEFORE UPDATE ON user_roles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER password_credentials_updated_at BEFORE UPDATE ON password_credentials FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
