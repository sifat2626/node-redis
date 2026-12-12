const { createClient } = require('redis');


const client = createClient({
    url: process.env.REDIS_URL,
    socket: {
        connectTimeout: 1000,
        reconnectStrategy: retries => {
            // Generate a random jitter between 0 – 100 ms:
            const jitter = Math.floor(Math.random() * 100);

            // Delay is an exponential backoff, (2^retries) * 50 ms, with a
            // maximum value of 3000 ms:
            const delay = Math.min(Math.pow(2, retries) * 50, 3000);

            return delay + jitter;
        }
    }
});

const connectRedis = async () => {
    if (client.isReady) return client;

    client.on('error', err => console.log('Redis Client Error', err));

    try {
        await client.connect();
        console.log('Redis connected');
        return client;
    } catch (error) {
        console.log(error);
    }
};



const pingRedis = async () => {
    if (!client.isReady) return null;

    try {
        const response = await client.ping();
        return response;
    } catch (error) {
        console.log(error);
    }
};

const validateKey = (key) => {
    if (typeof key !== 'string' || !key.trim()) {
        return { ok: false, code: 'INVALID_INPUT', message: 'A non-empty string key is required' };
    }
    return { ok: true, key: key.trim() };
};

const getCache = async (key) => {
    const keyCheck = validateKey(key);
    if (!keyCheck.ok) return keyCheck;

    if (!client.isReady) {
        return { ok: false, code: 'UNAVAILABLE', message: 'Redis is not available' };
    }

    try {
        const value = await client.get(keyCheck.key);
        if (value === null) {
            return { ok: false, code: 'NOT_FOUND', message: 'Cache miss' };
        }
        return { ok: true, data: JSON.parse(value) };
    } catch (error) {
        console.log(error);
        return { ok: false, code: 'INTERNAL_ERROR', message: 'Failed to get cache' };
    }
};

const setCache = async (key, value, ttl = 3600) => {
    const keyCheck = validateKey(key);
    if (!keyCheck.ok) return keyCheck;

    if (value === undefined) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Value is required' };
    }

    if (typeof ttl !== 'number' || !Number.isInteger(ttl) || ttl <= 0) {
        return { ok: false, code: 'INVALID_INPUT', message: 'TTL must be a positive integer' };
    }

    if (!client.isReady) {
        return { ok: false, code: 'UNAVAILABLE', message: 'Redis is not available' };
    }

    try {
        await client.set(keyCheck.key, JSON.stringify(value), { EX: ttl });
        return { ok: true, data: { key: keyCheck.key, value, ttl } };
    } catch (error) {
        console.log(error);
        return { ok: false, code: 'INTERNAL_ERROR', message: 'Failed to set cache' };
    }
};

const invalidateCache = async (key) => {
    const keyCheck = validateKey(key);
    if (!keyCheck.ok) return keyCheck;

    if (!client.isReady) {
        return { ok: false, code: 'UNAVAILABLE', message: 'Redis is not available' };
    }

    try {
        await client.del(keyCheck.key);
        return { ok: true, data: { key: keyCheck.key } };
    } catch (error) {
        console.log(error);
        return { ok: false, code: 'INTERNAL_ERROR', message: 'Failed to delete cache' };
    }
};

module.exports = {
    client,
    connectRedis,
    pingRedis,
    getCache,
    setCache,
    invalidateCache,
};

