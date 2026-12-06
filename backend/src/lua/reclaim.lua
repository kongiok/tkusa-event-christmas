-- 回收尚未寫入 Postgres 的訂單：座位放回、學號張數扣回
-- 與 confirm 互斥：同一筆訂單只會有其中一方成功
-- KEYS: 1 pending, 2 pending_data, 3 student_qty, 4 free:<floor>
-- ARGV: 1 serial

if redis.call('ZREM', KEYS[1], ARGV[1]) == 0 then
  return 0
end

local raw = redis.call('HGET', KEYS[2], ARGV[1])
redis.call('HDEL', KEYS[2], ARGV[1])
if not raw then
  return 0
end

local order = cjson.decode(raw)
local args = {}
for i = 1, #order.seats do
  args[#args + 1] = order.scores[i]
  args[#args + 1] = order.seats[i]
end
redis.call('ZADD', KEYS[4], unpack(args))

local left = redis.call('HINCRBY', KEYS[3], order.studentId, -#order.seats)
if left <= 0 then
  redis.call('HDEL', KEYS[3], order.studentId)
end

redis.call('DEL', order.idem)
return 1
