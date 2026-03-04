const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
    connectionString: 'postgresql://ritesh:-R1abc%40123@localhost:5432/lnm_lostandfound'
});

async function run() {
    try {
        const migrationPath = path.join(__dirname, 'backend/migrations/005_add_ocr_text.sql');
        const sql = fs.readFileSync(migrationPath, 'utf8');

        console.log('🚀 Executing migration: 005_add_ocr_text.sql');
        await pool.query(sql);
        console.log('✅ Migration succeeded!');
    } catch (err) {
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

run();
