-- 成就：解锁记录（每人每个成就一行，保留最早的解锁时间）
CREATE TABLE IF NOT EXISTS achievement_unlocks (
  user_id TEXT NOT NULL,
  ach_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, ach_id)
);
CREATE INDEX IF NOT EXISTS idx_ach_unlock_id ON achievement_unlocks(ach_id);

-- 成就：累计计数。进度 = 同一计数器下各事件数值之和；同一事件重复上报取较大值（幂等）
CREATE TABLE IF NOT EXISTS achievement_progress (
  user_id TEXT NOT NULL,
  counter TEXT NOT NULL, -- games / wins / kills / chars / chars_base / endings
  event TEXT NOT NULL,   -- 一局（o:存档id、r:房间id）、一局里的座位，或角色 / 结局 id
  amount INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, counter, event)
);
