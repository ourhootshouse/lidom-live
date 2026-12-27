-- LIDOM Worker D1 schema: devices, live activities, game state, API cache.

CREATE TABLE IF NOT EXISTS devices (
  device_token TEXT PRIMARY KEY,
  favorite_team_id INTEGER,
  game_start INTEGER NOT NULL DEFAULT 1,
  score_changes INTEGER NOT NULL DEFAULT 1,
  final_score INTEGER NOT NULL DEFAULT 1,
  sandbox INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_devices_favorite_team
  ON devices (favorite_team_id);

CREATE TABLE IF NOT EXISTS live_activities (
  activity_push_token TEXT PRIMARY KEY,
  game_pk INTEGER NOT NULL,
  device_token TEXT,
  sandbox INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_live_activities_game
  ON live_activities (game_pk);

CREATE TABLE IF NOT EXISTS game_states (
  game_pk INTEGER PRIMARY KEY,
  official_date TEXT,
  abstract_state TEXT,
  detailed_state TEXT,
  away_team_id INTEGER,
  home_team_id INTEGER,
  away_score INTEGER NOT NULL DEFAULT 0,
  home_score INTEGER NOT NULL DEFAULT 0,
  inning INTEGER,
  is_top_inning INTEGER,
  outs INTEGER,
  on_first INTEGER NOT NULL DEFAULT 0,
  on_second INTEGER NOT NULL DEFAULT 0,
  on_third INTEGER NOT NULL DEFAULT 0,
  last_play TEXT,
  payload TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_cache_expires
  ON api_cache (expires_at);
