-- Community game-thread comments and daily Pick'Em tables.

CREATE TABLE IF NOT EXISTS game_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_pk INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  team_id INTEGER,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_game_comments_game_created
  ON game_comments (game_pk, created_at DESC);

CREATE TABLE IF NOT EXISTS pickem_picks (
  device_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  game_pk INTEGER NOT NULL,
  game_date TEXT NOT NULL,
  picked_team_id INTEGER NOT NULL,
  result TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (device_id, game_pk)
);

CREATE INDEX IF NOT EXISTS idx_pickem_picks_date
  ON pickem_picks (game_date);

CREATE INDEX IF NOT EXISTS idx_pickem_picks_device_date
  ON pickem_picks (device_id, game_date DESC);
