CREATE TABLE IF NOT EXISTS review_decision_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES onboarding_application(id),
  reviewer_email VARCHAR(320) NOT NULL,
  decision VARCHAR(24) NOT NULL,
  reason VARCHAR(1000),
  resulting_version BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS review_decision_audit_application_idx
  ON review_decision_audit(application_id, created_at DESC);
