ALTER TABLE onboarding_application DROP CONSTRAINT IF EXISTS onboarding_application_rfc_user_key;
DROP INDEX IF EXISTS onboarding_application_rfc_user_key;
CREATE UNIQUE INDEX IF NOT EXISTS onboarding_application_role_rfc_key ON onboarding_application(role, rfc);
