-- 固定時間窗計數
-- KEYS: 1 counter
-- ARGV: 1 windowSec

local n = redis.call('INCR', KEYS[1])
if n == 1 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
end
return n
