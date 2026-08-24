-- Atomic token-bucket rate limiter.
-- One Redis round-trip per check: refill based on elapsed time, then try to
-- take a token. State is a hash {tokens, ts} that self-expires once a full
-- refill's worth of idle time has passed, so idle buckets don't leak memory.
--
-- KEYS[1] = bucket key (per-IP or per-tenant, scoped by route class)
-- ARGV[1] = capacity      (burst size, max tokens)
-- ARGV[2] = refillPerSec  (sustained rate, tokens added per second)
-- ARGV[3] = now           (epoch millis)
-- ARGV[4] = requested     (tokens this call costs, usually 1)
-- returns {allowed(1/0), remaining, retryAfterSeconds}

local key       = KEYS[1]
local capacity  = tonumber(ARGV[1])
local rate      = tonumber(ARGV[2])
local now       = tonumber(ARGV[3])
local requested = tonumber(ARGV[4])

local state  = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(state[1])
local ts     = tonumber(state[2])

if tokens == nil then
    tokens = capacity
    ts = now
end

-- Refill for the time elapsed since we last touched the bucket.
local elapsed = math.max(0, now - ts)
tokens = math.min(capacity, tokens + (elapsed * rate / 1000.0))

local allowed = 0
local retryAfter = 0
if tokens >= requested then
    tokens = tokens - requested
    allowed = 1
else
    -- Seconds until enough tokens accrue to satisfy this request.
    retryAfter = math.ceil((requested - tokens) / rate)
end

redis.call('HSET', key, 'tokens', tokens, 'ts', now)
-- Expire after the bucket would be fully refilled from empty (plus a second).
redis.call('EXPIRE', key, math.ceil(capacity / rate) + 1)

return {allowed, math.floor(tokens), retryAfter}
