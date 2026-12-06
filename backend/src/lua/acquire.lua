-- 管理員指定座位：確認座位仍空著、學號不超過上限後佔用
-- KEYS: 1 free:<floor>, 2 student_qty, 3 meta
-- ARGV: 1 studentId, 2 qtyDelta (>= 0), 3.. seat labels

local delta = tonumber(ARGV[2])
if delta > 0 then
  local max = tonumber(redis.call('HGET', KEYS[3], 'max_per_student') or '4')
  local held = tonumber(redis.call('HGET', KEYS[2], ARGV[1]) or '0')
  if held + delta > max then
    return cjson.encode({ r = 'LIMIT_EXCEEDED', held = held, max = max })
  end
end

for i = 3, #ARGV do
  if not redis.call('ZSCORE', KEYS[1], ARGV[i]) then
    return cjson.encode({ r = 'SEAT_TAKEN', seat = ARGV[i] })
  end
end

if #ARGV >= 3 then
  redis.call('ZREM', KEYS[1], unpack(ARGV, 3))
end
if delta > 0 then
  redis.call('HINCRBY', KEYS[2], ARGV[1], delta)
end
return cjson.encode({ r = 'OK' })
