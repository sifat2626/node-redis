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
    if (client.isOpen) return client;

    client.on('error', err => console.log('Redis Client Error', err));

    try {
        await client.connect();
        console.log('Redis connected');
        return client;
    } catch (error) {
        console.log(error);
        process.exit(1);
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

module.exports = { client, connectRedis, pingRedis };

