-- ASPEN Genesis 003: human authorization of REVIEW operations.
ALTER TABLE actions ADD COLUMN IF NOT EXISTS review_expires_at timestamptz;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS tool text;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS operation text;
ALTER TABLE actions DROP CONSTRAINT IF EXISTS actions_status_check;
ALTER TABLE actions ADD CONSTRAINT actions_status_check CHECK (status IN ('PENDING','EXECUTED','DENIED','PENDING_REVIEW','REJECTED','EXPIRED'));
CREATE TABLE IF NOT EXISTS reviews (
  action_id uuid PRIMARY KEY REFERENCES actions(id),   -- one decision per action: an approval can never be reused
  run_id text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('APPROVED_EXECUTED','APPROVED_DENIED','REJECTED','EXPIRED')),
  reason_code text NOT NULL,
  params_digest text NOT NULL,
  approver_ref text NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now()
);
