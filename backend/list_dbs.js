const { Client } = require('pg');

async function listDatabases() {
    const client = new Client({
        user: 'postgres',
        host: 'localhost',
        database: 'postgres',
        password: 'raj@mon@raj',
        port: 5432,
    });

    try {
        await client.connect();
        console.log('✅ Connection to "postgres" successful!');

        console.log('\n--- Databases ---');
        const dbRes = await client.query('SELECT datname FROM pg_database WHERE datistemplate = false');
        dbRes.rows.forEach(row => console.log(row.datname));

        console.log('\n--- Roles ---');
        const userRes = await client.query('SELECT rolname FROM pg_roles');
        userRes.rows.forEach(row => console.log(row.rolname));

        await client.end();
    } catch (err) {
        console.error('❌ Connection failed:', err.message);
    }
}

listDatabases();
