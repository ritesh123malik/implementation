-- Migration 010: Extend Audit Log for Claims
-- Renames columns to match senior architecture standards and relaxes action constraints.

BEGIN;

-- 1. Drop the restrictive check constraint on 'action'
-- The standard name is audit_log_action_check
ALTER TABLE audit_log DROP CONSTRAINT IF EXISTS audit_log_action_check;

-- 2. Rename columns to match requested schema
ALTER TABLE audit_log RENAME COLUMN row_id TO record_id;
ALTER TABLE audit_log RENAME COLUMN old_data TO old_value;
ALTER TABLE audit_log RENAME COLUMN new_data TO new_value;
ALTER TABLE audit_log RENAME COLUMN actor_email TO performed_by;
ALTER TABLE audit_log RENAME COLUMN actor_ip TO ip_address;

-- 3. Adjust ip_address type to TEXT for broader compatibility (from INET)
ALTER TABLE audit_log ALTER COLUMN ip_address TYPE TEXT USING ip_address::TEXT;

-- 4. Update the existing item audit trigger to use new column names
CREATE OR REPLACE FUNCTION fn_audit_items() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (table_name, record_id, action, old_value, new_value)
    VALUES (
        'items',
        COALESCE(NEW.id, OLD.id),
        TG_OP,
        CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
        CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Record migration
INSERT INTO schema_migrations (version) VALUES ('010_extend_audit_log_for_claims')
    ON CONFLICT DO NOTHING;

COMMIT;
