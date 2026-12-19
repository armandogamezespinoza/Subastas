CREATE TABLE user_status_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id UUID NOT NULL,
  actor_email VARCHAR(320) NOT NULL,
  action VARCHAR(24) NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX user_status_audit_target_idx ON user_status_audit(target_user_id, created_at DESC);
