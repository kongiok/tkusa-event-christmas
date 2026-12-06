-- 搶票：檢查開賣狀態、每人上限、庫存，並分配座位（整段原子執行）
-- 訂單序號由呼叫端產生後傳入，腳本只負責記錄
-- KEYS: 1 meta, 2 free:<floor>, 3 student_qty, 4 pending, 5 pending_data, 6 idem
-- ARGV: 1 studentId, 2 floor, 3 qty, 4 name, 5 nowMs, 6 idemTtlSec, 7 serial

local hit = redis.call('GET', KEYS[6])
if hit then
  return cjson.encode({ r = 'REPLAY', res = cjson.decode(hit) })
end

local meta = redis.call('HMGET', KEYS[1], 'status', 'open_at', 'max_per_student')
local now = tonumber(ARGV[5])
if meta[1] ~= 'open' or now < tonumber(meta[2] or '0') then
  return cjson.encode({ r = 'NOT_OPEN' })
end

local qty = tonumber(ARGV[3])
local max = tonumber(meta[3] or '4')
local held = tonumber(redis.call('HGET', KEYS[3], ARGV[1]) or '0')
if held + qty > max then
  return cjson.encode({ r = 'LIMIT_EXCEEDED', held = held, max = max })
end

local left = redis.call('ZCARD', KEYS[2])
if left < qty then
  return cjson.encode({ r = 'SOLD_OUT', left = left })
end

-- 依分數由小到大找 qty 個分數連續（同排相鄰）的空位
local function pick_adjacent(free)
  local start, len, prev = 1, 0, nil
  for i = 1, #free, 2 do
    local s = tonumber(free[i + 1])
    if prev ~= nil and s == prev + 1 then
      len = len + 1
    else
      start, len = i, 1
    end
    if len == qty then
      local out = {}
      for j = start, i + 1 do out[#out + 1] = free[j] end
      return out
    end
    prev = s
  end
  return nil
end

local window = 200
local picked = pick_adjacent(redis.call('ZRANGE', KEYS[2], 0, window - 1, 'WITHSCORES'))
if not picked and left > window then
  picked = pick_adjacent(redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES'))
end
local adjacent = picked ~= nil
if not picked then
  -- 盡量相鄰：找不到就依序取最前面的空位
  picked = redis.call('ZRANGE', KEYS[2], 0, qty - 1, 'WITHSCORES')
end

local seats, scores = {}, {}
for i = 1, #picked, 2 do
  seats[#seats + 1] = picked[i]
  scores[#scores + 1] = picked[i + 1]
end

local serial = ARGV[7]

redis.call('ZREM', KEYS[2], unpack(seats))
redis.call('HINCRBY', KEYS[3], ARGV[1], qty)

redis.call('HSET', KEYS[5], serial, cjson.encode({
  serial = serial, studentId = ARGV[1], name = ARGV[4], floor = ARGV[2],
  seats = seats, scores = scores, idem = KEYS[6],
}))
redis.call('ZADD', KEYS[4], ARGV[5], serial)

local res = cjson.encode({
  r = 'OK', serial = serial, seats = seats, adjacent = adjacent,
})
redis.call('SET', KEYS[6], res, 'EX', tonumber(ARGV[6]))
return res
