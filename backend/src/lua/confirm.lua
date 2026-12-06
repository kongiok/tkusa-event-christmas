-- 訂單已寫入 Postgres：移除待確認紀錄
-- 回傳 0 代表已被回收程式搶先處理，呼叫端必須放棄這筆訂單
-- KEYS: 1 pending, 2 pending_data
-- ARGV: 1 serial

local removed = redis.call('ZREM', KEYS[1], ARGV[1])
if removed == 1 then
  redis.call('HDEL', KEYS[2], ARGV[1])
end
return removed
