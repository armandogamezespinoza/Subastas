CREATE SEQUENCE buyer_folio_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seller_folio_seq START WITH 1 INCREMENT BY 1;
CREATE TABLE onboarding_application (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users(id),
  folio VARCHAR(24) NOT NULL UNIQUE,
  role VARCHAR(16) NOT NULL,
  legal_name VARCHAR(200) NOT NULL,
  rfc VARCHAR(13) NOT NULL UNIQUE,
  curp VARCHAR(18) NOT NULL UNIQUE,
  clabe VARCHAR(18),
  status VARCHAR(40) NOT NULL,
  version BIGINT NOT NULL DEFAULT 0,
  deposit_reference VARCHAR(32) UNIQUE,
  deposit_amount NUMERIC(12,2),
  deposit_proof_key VARCHAR(512),
  tracking_key VARCHAR(128),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE onboarding_document (
  id UUID PRIMARY KEY,
  application_id UUID NOT NULL REFERENCES onboarding_application(id),
  original_filename VARCHAR(255) NOT NULL,
  media_type VARCHAR(128) NOT NULL,
  storage_key VARCHAR(512) NOT NULL UNIQUE,
  sha256 VARCHAR(64) NOT NULL,
  expires_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT onboarding_document_hash_unique UNIQUE(sha256)
);
CREATE TABLE verified_email_token (
  token_id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(320) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX onboarding_status_idx ON onboarding_application(status, created_at);
