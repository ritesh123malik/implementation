const { Client } = require('pg');

const variations = [
    { user: 'ritesh', password: 'raj@mon@raj' },
    { user: 'ritesh', password: '-raj@mon@raj' },
    { user: 'postgres', password: 'raj@mon@raj' },
    { user: 'postgres', password: '-raj@mon@raj' },
    { user: 'postgres', password: '' }, // try no password for postgres
];

async function runTests() {
    for (const v of variations) {
        console.log(`Testing: User=${v.user}, Password=${v.password || '(none)'}`);
        const client = new Client({
            user: v.user,
            host: 'localhost',
            database: 'lnm_lostandfound',
            password: v.password,
            port: 5432,
        });

        try {
            await client.connect();
            console.log('✅ SUCCESS!');
            const res = await client.query('SELECT current_user, now()');
            console.log('DB Info:', res.rows[0]);
            await client.end();
            process.exit(0);
        } catch (err) {
            console.log(`❌ Failed: ${err.message}`);
        }
    }
    console.log('All variations failed.');
    process.exit(1);
}

runTests();
