-- Comment moderation reports (Apple Guideline 1.2 UGC compliance)
CREATE TABLE IF NOT EXISTS comment_reports (
  comment_id INTEGER NOT NULL,
  reporter_key TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'objectionable',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (comment_id, reporter_key)
);

CREATE INDEX IF NOT EXISTS idx_comment_reports_comment ON comment_reports (comment_id);
