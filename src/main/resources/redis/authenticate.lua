if redis.call('EXISTS', KEYS[3]) == 1 then return 0 end

if redis.call('GET', KEYS[2]) ~= ARGV[2] then return 0 end

if redis.call('HGET', KEYS[1], 'hash') ~= ARGV[1] then return 0 end

if redis.call('HGET', KEYS[1], 'generation') ~= ARGV[3] then return 0 end return 1
