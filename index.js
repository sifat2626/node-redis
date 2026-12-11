require('dotenv/config');
const express = require('express');
const {
  isRedisReady,
  connectRedis,
  closeRedis,
  pingRedis,
  setCache,
  getCache,
  getTtl,
  deleteCache,
} = require('./redisClient');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

function requireRedis(req, res, next) {
  if (!isRedisReady()) {
    return res.status(503).json({ error: 'Redis is not connected' });
  }
  return next();
}

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Express + node-redis server is running',
  });
});

app.get('/health', async (req, res) => {
  if (!isRedisReady()) {
    return res.status(503).json({
      status: 'error',
      redis: 'disconnected',
    });
  }

  try {
    const pong = await pingRedis();
    return res.json({ status: 'ok', redis: pong });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post(
  '/cache',
  requireRedis,
  asyncRoute(async (req, res) => {
    const { key, value, ttl } = req.body;
    if (!key || value === undefined) {
      return res.status(400).json({ error: 'Both "key" and "value" are required' });
    }

    await setCache(key, value, ttl);
    return res.status(201).json({ key, value, ttl: ttl ?? null });
  })
);

app.get(
  '/cache/:key',
  requireRedis,
  asyncRoute(async (req, res) => {
    const value = await getCache(req.params.key);
    if (value === null) {
      return res.status(404).json({ error: 'Key not found' });
    }
    return res.json({ key: req.params.key, value });
  })
);

app.delete(
  '/cache/:key',
  requireRedis,
  asyncRoute(async (req, res) => {
    const deleted = await deleteCache(req.params.key);
    if (!deleted) {
      return res.status(404).json({ error: 'Key not found' });
    }
    return res.json({ deleted: true, key: req.params.key });
  })
);

app.get(
  '/demo',
  requireRedis,
  asyncRoute(async (req, res) => {
    const key = 'demo:greeting';
    const value = `hello-redis-${Date.now()}`;

    await setCache(key, value, 60);
    const readBack = await getCache(key);

    return res.json({
      key,
      written: value,
      readBack,
      match: value === readBack,
    });
  })
);

app.get(
  '/demo/ttl',
  requireRedis,
  asyncRoute(async (req, res) => {
    const parsedTtl = Number(req.query.ttl);
    const ttlSeconds =
      Number.isFinite(parsedTtl) && parsedTtl >= 1 && parsedTtl <= 10
        ? Math.floor(parsedTtl)
        : 2;
    const key = `demo:ttl:${Date.now()}`;
    const value = 'expires-soon';

    await setCache(key, value, ttlSeconds);
    const beforeExpiry = await getCache(key);
    const remainingTtl = await getTtl(key);

    await new Promise((resolve) => setTimeout(resolve, (ttlSeconds + 1) * 1000));

    const afterExpiry = await getCache(key);
    return res.json({
      key,
      ttlSeconds,
      beforeExpiry,
      remainingTtl,
      afterExpiry,
      expired: afterExpiry === null,
    });
  })
);

app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message });
});

async function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });

  connectRedis().catch((err) => {
    console.error('Failed to connect to Redis on startup:', err.message);
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);

    await new Promise((resolve) => {
      server.close(() => {
        console.log('HTTP server closed');
        resolve();
      });
    });

    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
