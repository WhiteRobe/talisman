-- 金冠币与商店：一张流水表就是钱包。
-- 余额 = 这个账号所有流水的 amount 之和；已买下的商品 = kind 为 buy 的流水（ref = 'buy:<奖励 id>'）。
-- 每次改动都只有一条 INSERT 语句（结算按每日上限算好金额、购买带着余额条件），D1 没有跨语句事务也能保证原子；
-- UNIQUE(user_id, ref) 保证同一局只结算一次（ref = 'r:<房间 id>' / 'o:<种子>'）、同一件商品只能买一次。
CREATE TABLE IF NOT EXISTS coin_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  kind TEXT NOT NULL,     -- earn（对局结算）/ buy（商店购买）
  amount INTEGER NOT NULL, -- 结算为正（可以是 0：到了每日上限），购买为负
  day TEXT NOT NULL,      -- 北京时间日期 YYYY-MM-DD（每日上限按它算）
  detail TEXT,            -- JSON：结算明细（shared/coins.ts 的 EarnCalc）或买下的商品
  at INTEGER NOT NULL,
  UNIQUE (user_id, ref)
);
CREATE INDEX IF NOT EXISTS idx_coin_user_day ON coin_ledger(user_id, day);
