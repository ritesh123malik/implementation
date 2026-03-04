-- Migration 008: Create Claims Table
-- Handles the process of users claiming lost/found items.

CREATE TABLE IF NOT EXISTS claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  claimant_email TEXT NOT NULL REFERENCES users(email),
  claimant_uid TEXT NOT NULL,  -- Firebase UID of person claiming
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 1000),
  proof_description TEXT,  -- Optional: "I can describe what's in the bag"
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  UNIQUE(item_id, claimant_uid)  -- One claim per user per item
);

CREATE INDEX IF NOT EXISTS idx_claims_item_id ON claims(item_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant_uid ON claims(claimant_uid);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);

INSERT INTO schema_migrations (version) VALUES ('008_create_claims')
    ON CONFLICT DO NOTHING;
