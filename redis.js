const { createClient } = require('redis');
const dotenv = require('dotenv');
dotenv.config();

const connectRedis = async () => {
    const client = createClient({
        url: process.env.REDIS_URL,
        socket: {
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

    client.on('error', err => console.log('Redis Client Error', err));

    const redis = await client.connect();
    if (redis) {
        console.log('Redis connected');
    }
    return redis;
};

module.exports = { connectRedis };

