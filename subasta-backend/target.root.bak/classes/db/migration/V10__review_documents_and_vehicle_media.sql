ALTER TABLE onboarding_document
  ADD COLUMN document_type VARCHAR(40) NOT NULL DEFAULT 'DOCUMENTO_KYC';

CREATE TABLE vehicle_document (
  id UUID PRIMARY KEY,
  unit_id UUID NOT NULL REFERENCES vehicle_unit(id) ON DELETE CASCADE,
  document_type VARCHAR(40) NOT NULL,
  photo_slot VARCHAR(40),
  original_filename VARCHAR(255) NOT NULL,
  media_type VARCHAR(128) NOT NULL,
  storage_key VARCHAR(512) NOT NULL UNIQUE,
  sha256 VARCHAR(64) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  expires_at DATE
);
CREATE INDEX idx_vehicle_document_unit_created ON vehicle_document(unit_id, created_at);
