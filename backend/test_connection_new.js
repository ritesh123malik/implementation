const { Client } = require('pg');

async function testConnection() {
    const client = new Client({
        user: 'ritesh',
        host: 'localhost',
        database: 'lnm_lostandfound',
        password: 'raj@mon@raj',
        port: 5432,
    });

    try {
        await client.connect();
        console.log('✅ Connection successful!');

        const res = await client.query('SELECT NOW()');
        console.log('Current Time from DB:', res.rows[0]);

        await client.end();
    } catch (err) {
        console.error('❌ Connection failed:', err.message);
        process.exit(1);
    }
}

testConnection();
