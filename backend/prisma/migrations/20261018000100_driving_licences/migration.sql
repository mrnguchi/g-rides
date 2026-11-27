CREATE TABLE licence_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'under_review' CHECK (status IN ('under_review', 'approved', 'rejected')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES users(id),
  rejection_reason TEXT,
  expires_on DATE,
  CHECK ((status = 'under_review' AND reviewed_at IS NULL AND reviewed_by IS NULL AND rejection_reason IS NULL AND expires_on IS NULL)
    OR (status = 'approved' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL AND rejection_reason IS NULL AND expires_on IS NOT NULL)
    OR (status = 'rejected' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL AND length(trim(rejection_reason)) BETWEEN 5 AND 500 AND expires_on IS NULL)),
  CHECK (reviewed_by IS NULL OR reviewed_by <> user_id)
);
CREATE INDEX licence_submissions_user_idx ON licence_submissions(user_id, submitted_at DESC);
CREATE UNIQUE INDEX licence_submissions_pending_idx ON licence_submissions(user_id) WHERE status = 'under_review';
CREATE INDEX licence_submissions_queue_idx ON licence_submissions(status, submitted_at);

CREATE TABLE licence_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES licence_submissions(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('front', 'back', 'pdf')),
  public_id TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'application/pdf')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 10485760),
  UNIQUE(submission_id, side)
);

-- Staff access is provisioned explicitly; a customer or owner role grants no review rights.
CREATE TABLE licence_reviewers (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A pending upload is registered before contacting storage, so interrupted uploads can be cleaned up.
CREATE TABLE licence_upload_cleanup (
  public_id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
