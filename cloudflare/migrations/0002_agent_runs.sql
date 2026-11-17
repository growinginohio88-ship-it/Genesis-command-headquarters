CREATE TABLE IF NOT EXISTS agent_runs (
 id TEXT PRIMARY KEY, work_item_id TEXT NOT NULL, command_id TEXT NOT NULL,
 role_id TEXT NOT NULL, status TEXT NOT NULL,
 provider TEXT NOT NULL DEFAULT 'none', model TEXT NOT NULL DEFAULT 'none',
 input_digest TEXT NOT NULL, output_summary TEXT NOT NULL DEFAULT '',
 error_code TEXT NOT NULL DEFAULT '', attempt_count INTEGER NOT NULL DEFAULT 0,
 max_attempts INTEGER NOT NULL DEFAULT 2, usage_json TEXT NOT NULL DEFAULT '{}',
 cost_usd REAL NOT NULL DEFAULT 0, idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, updated_at TEXT NOT NULL,
 FOREIGN KEY(work_item_id) REFERENCES work_items(id),
 FOREIGN KEY(command_id) REFERENCES commands(id)
);
CREATE INDEX IF NOT EXISTS idx_agent_runs_created ON agent_runs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_runs_work_status ON agent_runs(work_item_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_runs_one_active_per_work ON agent_runs(work_item_id) WHERE status IN ('prepared','running');
