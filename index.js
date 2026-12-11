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
