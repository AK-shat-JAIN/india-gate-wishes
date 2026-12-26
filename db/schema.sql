-- Dedicated database for India Gate Wishes. No Salesforce or League tickets.
CREATE TABLE IF NOT EXISTS wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 250),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  display_rank bigint,
  pos_x double precision CHECK (pos_x IS NULL OR (pos_x BETWEEN 4 AND 94)),
  pos_y double precision CHECK (pos_y IS NULL OR (pos_y BETWEEN 5 AND 83)),
  CHECK ((status='approved')=(approved_at IS NOT NULL)),
  CHECK ((pos_x IS NULL)=(pos_y IS NULL))
);
ALTER TABLE wishes ADD COLUMN IF NOT EXISTS display_rank bigint;
CREATE INDEX IF NOT EXISTS wishes_display_order_idx ON wishes (display_rank ASC NULLS FIRST, approved_at DESC, id DESC) WHERE status='approved';
CREATE INDEX IF NOT EXISTS wishes_approved_order_idx ON wishes (approved_at DESC, id DESC) WHERE status='approved';
CREATE INDEX IF NOT EXISTS wishes_moderation_idx ON wishes (status, created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS admin_account (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,40}$'),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx ON admin_sessions (expires_at);
CREATE TABLE IF NOT EXISTS rate_buckets (
  rate_key text NOT NULL,
  bucket bigint NOT NULL,
  hits integer NOT NULL DEFAULT 1 CHECK (hits>0),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (rate_key,bucket)
);
CREATE INDEX IF NOT EXISTS rate_buckets_expiry_idx ON rate_buckets (expires_at);
