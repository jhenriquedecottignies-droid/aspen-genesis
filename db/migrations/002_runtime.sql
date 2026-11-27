-- ASPEN Genesis 002: sessions, event trail (hash-chained), rate limits, LLM usage.
CREATE TABLE IF NOT EXISTS runs (
  id text PRIMARY KEY,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id bigserial PRIMARY KEY,
  run_id text NOT NULL,
  ts timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL,                 -- action | delegation | scenario | agent
  agent_id text,
  decision text,
  reason_code text,
  summary text,
  source text NOT NULL DEFAULT 'external',  -- external | real_agent | deterministic_scenario | deterministic_fallback
  action_id uuid,
  mandate_id uuid,
  amount_cents bigint,
  prev_hash text NOT NULL,
  hash text NOT NULL
);
CREATE INDEX IF NOT EXISTS events_run_idx ON events (run_id, id);
CREATE TABLE IF NOT EXISTS rate_limits (
  key text NOT NULL,
  window_start bigint NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
CREATE TABLE IF NOT EXISTS llm_usage (
  id bigserial PRIMARY KEY,
  run_id text NOT NULL,
  model text NOT NULL,
  in_tokens int NOT NULL,
  out_tokens int NOT NULL,
  cost_micro_usd bigint NOT NULL,     -- ESTIMATE from list prices, not a bill
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mandates ADD COLUMN IF NOT EXISTS label text;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'external';
