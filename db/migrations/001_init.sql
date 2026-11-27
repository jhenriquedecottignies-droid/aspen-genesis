-- ASPEN Genesis 001: core schema (PASSPORT + SENTINEL). Money in integer cents (BRL).
CREATE TABLE IF NOT EXISTS agents (
  id text NOT NULL,
  run_id text NOT NULL,
  display_name text NOT NULL,
  credential_hash text NOT NULL,
  kind text NOT NULL DEFAULT 'fixture' CHECK (kind IN ('fixture','llm')),
  PRIMARY KEY (run_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS agents_cred_idx ON agents (credential_hash);

CREATE TABLE IF NOT EXISTS mandates (
  id uuid PRIMARY KEY,
  run_id text NOT NULL,
  parent_id uuid REFERENCES mandates(id),
  agent_id text NOT NULL,
  cap_cents bigint NOT NULL CHECK (cap_cents >= 0),
  per_tx_cents bigint NOT NULL CHECK (per_tx_cents >= 0),
  review_above_cents bigint NOT NULL CHECK (review_above_cents >= 0),
  tools text[] NOT NULL,
  recipients text[] NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  jws text NOT NULL,
  consumed_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_overspend CHECK (consumed_cents <= cap_cents)
);
CREATE INDEX IF NOT EXISTS mandates_run_idx ON mandates (run_id);

CREATE TABLE IF NOT EXISTS actions (
  id uuid PRIMARY KEY,
  run_id text NOT NULL,
  mandate_id uuid NOT NULL REFERENCES mandates(id),
  agent_id text NOT NULL,
  idempotency_key text NOT NULL,
  params_digest text NOT NULL,
  params jsonb NOT NULL,
  amount_cents bigint NOT NULL,
  decision text,                       -- ALLOW | DENY | REVIEW (null while in flight)
  reason_code text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','EXECUTED','DENIED','PENDING_REVIEW')),
  policy_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, agent_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS executions (
  id uuid PRIMARY KEY,
  action_id uuid NOT NULL UNIQUE REFERENCES actions(id),
  run_id text NOT NULL,
  recipient_id text NOT NULL,
  amount_cents bigint NOT NULL,
  simulated boolean NOT NULL DEFAULT true,   -- no real money moves in Genesis
  created_at timestamptz NOT NULL DEFAULT now()
);
