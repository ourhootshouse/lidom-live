-- Optional user accounts, opaque sessions, and user_id links for comments & Pick'Em.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  email TEXT,
  email_lower TEXT UNIQUE,
  password_hash TEXT,
  apple_sub TEXT UNIQUE,
  favorite_team_id INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);

ALTER TABLE game_comments ADD COLUMN user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_game_comments_user ON game_comments (user_id);

ALTER TABLE pickem_picks ADD COLUMN user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_pickem_picks_user_date ON pickem_picks (user_id, game_date DESC);
