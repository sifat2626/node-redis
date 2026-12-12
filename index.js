require('dotenv/config');
const express = require('express');
const {
  connectRedis,
  client,
  pingRedis,
  getCache,
  setCache,
  invalidateCache,
} = require('./redis');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

const STATUS_MAP = {
  INVALID_INPUT: 400,
  UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

app.get('/health', async (req, res) => {
  const pong = await pingRedis();
  if (!pong) {
    return res.status(503).json({ status: 'error', pong: 'redis is not ready' });
  }
  res.json({ status: 'ok', pong });
});

app.post('/cache/set', async (req, res) => {
  try {
    const { key, value, ttl } = req.body ?? {};
    const result = await setCache(key, value, ttl);

    if (!result.ok) {
      return res
        .status(STATUS_MAP[result.code] || 500)
        .json({ success: false, message: result.message });
    }

    res.status(201).json({
      success: true,
      message: 'Cache set successfully',
      data: result.data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.get('/cache/get', async (req, res) => {
  try {
    const { key } = req.query;
    const result = await getCache(key);

    if (!result.ok) {
      return res
        .status(STATUS_MAP[result.code] || 500)
        .json({ success: false, message: result.message });
    }

    res.status(200).json({
      success: true,
      hit: result.hit,
      data: result.data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.delete('/cache/delete', async (req, res) => {
  try {
    const { key } = req.query;
    const result = await invalidateCache(key);

    if (!result.ok) {
      return res
        .status(STATUS_MAP[result.code] || 500)
        .json({ success: false, message: result.message });
    }

    res.status(200).json({
      success: true,
      message: 'Cache invalidated successfully',
      data: result.data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.listen(PORT, async () => {
  try {
    await connectRedis();
  } catch (error) {
    console.error('Failed to connect to Redis on startup:', error.message);
  }
  console.log(`Server listening on http://localhost:${PORT}`);
});