CREATE TABLE user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  photo_url TEXT,
  photo_public_id TEXT,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'fr')),
  notifications JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(notifications) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((photo_url IS NULL) = (photo_public_id IS NULL))
);

CREATE TABLE owner_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL DEFAULT '',
  introduction VARCHAR(400) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Keep failed Cloudinary deletions available for retry without retaining the user's photo.
CREATE TABLE media_cleanup_jobs (
  public_id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
