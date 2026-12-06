-- 釋放座位並扣回學號張數（取消訂單、換座位、補償失敗操作）
-- KEYS: 1 free:<floor>, 2 student_qty
-- ARGV: 1 studentId, 2 qtyDelta (>= 0), 3.. score, label, score, label ...

local delta = tonumber(ARGV[2])
if delta > 0 then
  local left = redis.call('HINCRBY', KEYS[2], ARGV[1], -delta)
  if left <= 0 then
    redis.call('HDEL', KEYS[2], ARGV[1])
  end
end

if #ARGV >= 4 then
  redis.call('ZADD', KEYS[1], unpack(ARGV, 3))
end
return 1
