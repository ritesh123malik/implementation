-- Migration 006: Create Pending Emails Table
-- Fallback storage for emails when Redis/BullMQ is unavailable.

CREATE TABLE IF NOT EXISTS pending_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  to_address TEXT NOT NULL,
  subject TEXT NOT NULL,
  template TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pending_emails_status ON pending_emails(status) WHERE status = 'pending';

INSERT INTO schema_migrations (version) VALUES ('006_create_pending_emails')
    ON CONFLICT DO NOTHING;
