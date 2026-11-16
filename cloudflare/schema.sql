CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, objective TEXT NOT NULL,
 department TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS approvals (
 id TEXT PRIMARY KEY, task_id TEXT NOT NULL, action TEXT NOT NULL,
 rationale TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
 id TEXT PRIMARY KEY, event TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
 id TEXT PRIMARY KEY, task_id TEXT NOT NULL, review_type TEXT NOT NULL,
 status TEXT NOT NULL, prompt TEXT NOT NULL, response TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS performance_logs (
 id TEXT PRIMARY KEY, task_id TEXT, log_type TEXT NOT NULL,
 period_start TEXT NOT NULL, period_end TEXT NOT NULL, speed INTEGER NOT NULL,
 agenda_alignment INTEGER NOT NULL, reasoning_quality INTEGER NOT NULL,
 first_pass_quality INTEGER NOT NULL, correction_handling INTEGER NOT NULL,
 efficiency INTEGER NOT NULL, transparency INTEGER NOT NULL,
 correction_count INTEGER NOT NULL, evidence TEXT NOT NULL, summary TEXT NOT NULL,
 grok_verdict TEXT NOT NULL, weighted_score REAL NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS commands (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, objective TEXT NOT NULL,
 priority TEXT NOT NULL, status TEXT NOT NULL, owner_constraints TEXT NOT NULL,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS work_items (
 id TEXT PRIMARY KEY, command_id TEXT NOT NULL, title TEXT NOT NULL,
 objective TEXT NOT NULL, department TEXT NOT NULL, assignee_role TEXT NOT NULL,
 priority TEXT NOT NULL, status TEXT NOT NULL, dependencies TEXT NOT NULL,
 deliverable TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL, blocker TEXT NOT NULL DEFAULT '',
 FOREIGN KEY(command_id) REFERENCES commands(id)
);
CREATE TABLE IF NOT EXISTS work_item_reviews (
 work_item_id TEXT NOT NULL, review_id TEXT NOT NULL,
 PRIMARY KEY(work_item_id, review_id)
);
CREATE TABLE IF NOT EXISTS login_attempts (
 ip_hash TEXT PRIMARY KEY, failures INTEGER NOT NULL,
 window_start INTEGER NOT NULL, blocked_until INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_commands_created ON commands(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_command ON work_items(command_id);
CREATE INDEX IF NOT EXISTS idx_work_status ON work_items(status);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit(created_at DESC);
