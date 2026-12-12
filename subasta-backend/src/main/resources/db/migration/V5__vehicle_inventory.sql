CREATE TABLE vehicle_unit (
  id UUID PRIMARY KEY,
  seller_id UUID NOT NULL REFERENCES users(id),
  vin VARCHAR(17) NOT NULL UNIQUE,
  status VARCHAR(40) NOT NULL,
  invoice_key VARCHAR(512),
  description VARCHAR(2000),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE TABLE vehicle_photo (
  unit_id UUID NOT NULL REFERENCES vehicle_unit(id) ON DELETE CASCADE,
  slot VARCHAR(32) NOT NULL,
  storage_key VARCHAR(512) NOT NULL,
  PRIMARY KEY(unit_id, slot)
);
