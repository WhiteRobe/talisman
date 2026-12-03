-- 成就奖励（外观）的装备：每个账号一行。
-- equip 是 JSON：{ dice, base, frame, title, finale }，每类存奖励的 key（定义见 src/shared/rewards.ts）。
-- 哪些奖励已解锁不存表，按 achievement_unlocks 现算；读出来时没解锁的项换回默认。
CREATE TABLE IF NOT EXISTS cosmetics (
  user_id TEXT PRIMARY KEY,
  equip TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
