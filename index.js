require('dotenv/config');
const express = require('express');
const { connectRedis, client, pingRedis } = require('./redis');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

app.get('/health', async (req, res) => {
  const pong = await pingRedis(client);
  if (!pong) {
    return res.json({ status: 'error', pong: 'redis is not ready' });
  }
  res.json({ status: 'ok', pong });
});

app.listen(PORT, async () => {
  const redis = await connectRedis();

  console.log(`Server listening on http://localhost:${PORT}`);
});

app.post("/cache/set", async (req, res) => {
  const { key, value, ttl } = req.body;
  const setCache = await setCache(key, value, ttl);
  if (!setCache) {
    return res.json({ success: false, message: "Something went wrong" })
  }
  res.json({ success: true, message: "Cache set successfully", data })
})

app.get("/cache/get", async (req, res) => {
  const { key } = req.body;
  const getCache = await getCache(key);
  if (!getCache) {
    return res.json({ success: false, message: "Something went wrong" })
  }
  res.json({ success: true, message: "Cache get successfully", data })
})

app.delete("/cache/delete", async (req, res) => {
  const { key } = req.body;
  const deleteCache = await invalidateCache(key);
  if (!deleteCache) {
    return res.json({ success: false, message: "Something went wrong" })
  }
  res.json({ success: true, message: "Cache delete successfully", data })
})