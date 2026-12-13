ALTER TABLE onboarding_application
  DROP CONSTRAINT IF EXISTS onboarding_application_user_id_key;

ALTER TABLE onboarding_application
  DROP CONSTRAINT IF EXISTS onboarding_application_curp_key;

ALTER TABLE onboarding_application
  DROP CONSTRAINT IF EXISTS onboarding_application_rfc_key;

ALTER TABLE onboarding_application
  ADD COLUMN IF NOT EXISTS regimen_fiscal VARCHAR(3);

CREATE UNIQUE INDEX IF NOT EXISTS onboarding_application_role_curp_key
  ON onboarding_application(role, curp);

CREATE UNIQUE INDEX IF NOT EXISTS onboarding_application_rfc_user_key
  ON onboarding_application(rfc, user_id);
