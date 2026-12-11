require('dotenv/config');
const express = require('express');
const { connectRedis } = require('./redis');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, async () => {
  const redis = await connectRedis();
  if (!redis) {
    console.log('Redis connection failed');
    process.exit(1);
  }
  console.log(`Server listening on http://localhost:${PORT}`);
});
