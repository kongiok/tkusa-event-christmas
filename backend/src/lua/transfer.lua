-- 管理員修改訂單學號：把張數從舊學號移到新學號
-- KEYS: 1 student_qty, 2 meta
-- ARGV: 1 fromStudentId, 2 toStudentId, 3 qty, 4 force ('1' 時略過上限檢查，用於還原)

local qty = tonumber(ARGV[3])
if ARGV[4] ~= '1' then
  local max = tonumber(redis.call('HGET', KEYS[2], 'max_per_student') or '4')
  local held = tonumber(redis.call('HGET', KEYS[1], ARGV[2]) or '0')
  if held + qty > max then
    return cjson.encode({ r = 'LIMIT_EXCEEDED', held = held, max = max })
  end
end

redis.call('HINCRBY', KEYS[1], ARGV[2], qty)
local left = redis.call('HINCRBY', KEYS[1], ARGV[1], -qty)
if left <= 0 then
  redis.call('HDEL', KEYS[1], ARGV[1])
end
return cjson.encode({ r = 'OK' })
