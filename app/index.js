const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const { createClient } = require('redis');
const os = require('os');

const app = express();
const port = 8000;

const DATABASE_URL = process.env.DATABASE_URL;
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';

const pool = new Pool({
    connectionString: DATABASE_URL,
});

const redisClient = createClient({
    url: REDIS_URL,
});

redisClient.on('error', (err) => console.error('Помилка Redis:', err));

async function initRedis() {
    await redisClient.connect();
}

initRedis();

async function logVisitToDb() {
    const client = await pool.connect();

    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS visits (
                id SERIAL PRIMARY KEY,
                visited_at TIMESTAMP DEFAULT NOW()
            );
        `);

        await client.query('INSERT INTO visits DEFAULT VALUES;');

        const res = await client.query('SELECT COUNT(*) FROM visits;');

        return parseInt(res.rows[0].count, 10);
    } finally {
        client.release();
    }
}

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/stats', async (req, res) => {
    try {
        const redisHits = await redisClient.incr('hits');
        const dbRecords = await logVisitToDb();

        res.json({
            status: 'FAIL',
            served_by_container: os.hostname(),
            redis_cache_hits: redisHits,
            postgres_persistent_records: dbRecords,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Internal Server Error',
            details: err.message,
        });
    }
});

app.get('/api/cache-test', async (req, res) => {
    const now = new Date().toISOString();

    res.json({
        message: 'Ця відповідь може бути закешована Nginx',
        generated_at: now,
        served_by_container: os.hostname(),
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Node.js застосунок запущено на порті ${port}`);
});