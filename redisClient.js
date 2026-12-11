const { createClient } = require('redis');

function buildRedisConfig() {
  const socketOptions = {
    connectTimeout: 5000,
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        console.error('Redis reconnect limit reached; stopping retries.');
        return new Error('Redis reconnect limit reached');
      }
      return Math.min(retries * 500, 5000);
    },
  };

  const url = process.env.REDIS_URL?.trim();
  if (url) {
    return {
      url,
      socket: socketOptions,
    };
  }

  const host = process.env.REDIS_HOST?.trim();
  const port = Number(process.env.REDIS_PORT) || 6379;
  const username = process.env.REDIS_USERNAME?.trim() || 'default';
  const password = process.env.REDIS_PASSWORD?.trim();
  const useTls = process.env.REDIS_TLS === 'true';

  if (!host) {
    return null;
  }

  return {
    username,
    password,
    socket: {
      ...socketOptions,
      host,
      port,
      ...(useTls ? { tls: true } : {}),
    },
  };
}

const config = buildRedisConfig();
const redisClient = config ? createClient(config) : null;

if (redisClient) {
  redisClient.on('error', (err) => {
    console.error('Redis Client Error:', err.message);
  });

  redisClient.on('connect', () => {
    console.log('Connecting to Redis Cloud...');
  });

  redisClient.on('ready', () => {
    console.log('Connected to Redis Cloud');
  });

  redisClient.on('reconnecting', () => {
    console.warn('Reconnecting to Redis...');
  });

  redisClient.on('end', () => {
    console.log('Redis connection closed');
  });
}

function isRedisReady() {
  return Boolean(redisClient && redisClient.isReady);
}

function assertReady() {
  if (!isRedisReady()) {
    const err = new Error('Redis is not connected');
    err.statusCode = 503;
    throw err;
  }
}

async function connectRedis() {
  if (!redisClient) {
    console.warn(
      'Redis credentials not configured in .env (set REDIS_URL or REDIS_HOST/REDIS_PORT/REDIS_PASSWORD).'
    );
    return false;
  }

  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    return true;
  } catch (err) {
    console.error('Failed to connect to Redis:', err.message);
    return false;
  }
}

async function closeRedis() {
  if (!redisClient || !redisClient.isOpen) {
    return;
  }

  try {
    if (redisClient.isReady) {
      await redisClient.quit();
    } else {
      await redisClient.disconnect();
    }
  } catch (err) {
    console.error('Error closing Redis connection:', err.message);
    try {
      await redisClient.disconnect();
    } catch {
      // Ignore secondary disconnect errors during shutdown
    }
  }
}

async function pingRedis() {
  assertReady();
  return redisClient.ping();
}

async function setCache(key, value, ttlSeconds) {
  assertReady();
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const options = ttlSeconds ? { EX: Number(ttlSeconds) } : undefined;
  return redisClient.set(key, serialized, options);
}

async function getCache(key) {
  assertReady();
  const raw = await redisClient.get(key);
  if (raw === null) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

async function getTtl(key) {
  assertReady();
  return redisClient.ttl(key);
}

async function deleteCache(key) {
  assertReady();
  return redisClient.del(key);
}

module.exports = {
  redisClient,
  isRedisReady,
  connectRedis,
  closeRedis,
  pingRedis,
  setCache,
  getCache,
  getTtl,
  deleteCache,
};
