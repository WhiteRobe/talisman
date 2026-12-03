-- 战绩统计：每局一行，补 match_results 没有的结局、开局时间和各座位的统计摘要。
-- 单独建表（不 ALTER 旧表），本地模式每次启动重跑迁移也不会出错；旧对局没有这一行，统计页按缺省处理。
CREATE TABLE IF NOT EXISTS match_stats (
  match_id INTEGER PRIMARY KEY,
  ending TEXT,          -- 结局 id（command 为标准谕令术）
  started_at INTEGER,   -- 开局时间（算时长；缺省为空）
  seats TEXT NOT NULL   -- JSON：按座位的 SeatDigest（击败数、阵亡数、护符数、战斗、死因……）
);
