local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local expiry = tonumber(ARGV[3])

if expiry <= now or redis.call('EXISTS', 'revoked:' .. ARGV[1]) == 1 then return 0 end

local previous = redis.call('HGET', KEYS[1], 'hash')
local previousExpiry = tonumber(redis.call('HGET', KEYS[1], 'expires'))

if previous and previous ~= ARGV[1] then
    if previousExpiry and previousExpiry > now then
        redis.call('SET', 'revoked:' .. previous, '1', 'PXAT', previousExpiry)
    end
    redis.call('DEL', 'access_token:' .. previous)
end

redis.call('SET', 'access_token:' .. ARGV[1], ARGV[2], 'PXAT', expiry)
redis.call('HSET', KEYS[1], 'hash', ARGV[1], 'expires', ARGV[3], 'generation', ARGV[4])
redis.call('PEXPIREAT', KEYS[1], expiry)
return 1
