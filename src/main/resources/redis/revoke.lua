local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local current = redis.call('HGET', KEYS[1], 'hash')
local expiry = tonumber(redis.call('HGET', KEYS[1], 'expires'))

if current then
    if expiry and expiry > now then
        redis.call('SET', 'revoked:' .. current, '1', 'PXAT', expiry)
    end
    redis.call('DEL', 'access_token:' .. current)
end

if tonumber(ARGV[2]) > now then
    redis.call('SET', 'revoked:' .. ARGV[1], '1', 'PXAT', ARGV[2])
end
redis.call('DEL', 'access_token:' .. ARGV[1], KEYS[1])
return 1
