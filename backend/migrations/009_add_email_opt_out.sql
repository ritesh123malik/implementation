-- 009_add_email_opt_out.sql
-- Adds a preference toggle for email notifications.

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN users.email_notifications_enabled IS 'Whether the user wants to receive automated email notifications (confirmation, resolution, etc.)';
