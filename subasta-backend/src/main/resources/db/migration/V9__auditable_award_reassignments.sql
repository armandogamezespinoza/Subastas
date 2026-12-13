ALTER TABLE award DROP CONSTRAINT award_lot_id_key;
ALTER TABLE award ADD COLUMN superseded_by UUID REFERENCES award(id);
CREATE UNIQUE INDEX uq_award_active_lot ON award(lot_id) WHERE status <> 'REASIGNADA';
CREATE TABLE award_reassignment(
  id UUID PRIMARY KEY,
  previous_award_id UUID NOT NULL REFERENCES award(id),
  new_award_id UUID NOT NULL REFERENCES award(id),
  operator_id UUID NOT NULL REFERENCES users(id),
  reason VARCHAR(500) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
