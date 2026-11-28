CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS match_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL,
  players TEXT NOT NULL, -- JSON：[{userId, name, character, ai}]
  winner_user TEXT,
  winner_name TEXT,
  winner_character TEXT,
  reason TEXT NOT NULL,
  rounds INTEGER NOT NULL,
  options TEXT NOT NULL, -- JSON
  finished_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_match_finished ON match_results(finished_at);

-- 参与者索引，查个人战绩用
CREATE TABLE IF NOT EXISTS match_players (
  match_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (match_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_mp_user ON match_players(user_id);
