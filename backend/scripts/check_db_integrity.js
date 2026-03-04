/**
 * check_db_integrity.js
 * 
 * Migration Safeguard Script.
 * Verifies that the current 'items' table schema still satisfies the 
 * compatibility contract required by the frontend.
 * 
 * Runs as part of CI or manual deployment check.
 */

const { Pool } = require('pg');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function runAudit() {
    console.log('🔍 Starting Database Architecture Audit...');

    try {
        // 1. Check if legacy view exists (Warning only)
        const viewCheck = await pool.query(`
            SELECT EXISTS (
                SELECT FROM pg_views 
                WHERE schemaname = 'public' 
                AND viewname = 'v_items_compat'
            );
        `);
        const viewExists = viewCheck.rows[0].exists;
        if (viewExists) {
            console.log('⚠️  DEPRECATION WARNING: v_items_compat still exists in database. Ensure all code has migrated to ItemModel.');
        }

        // 2. Validate ItemModel SQL Contract
        // This query mirrors the ITEM_COMPAT_COLUMNS logic in src/models/ItemModel.ts
        const contractSql = `
            SELECT 
                row_seq AS "rowIndex",
                type,
                item,
                CASE WHEN phone IS NOT NULL THEN description || ' Phone: ' || phone ELSE description END AS "desc",
                created_at AS date,
                status
            FROM items 
            LIMIT 1
        `;

        console.log('💎 Validating ItemModel SQL Contract...');
        await pool.query(contractSql);
        console.log('✅ ItemModel contract satisfied.');

        // 3. Check for specific required columns
        const columns = ['id', 'row_seq', 'type', 'item', 'description', 'reporter_email', 'status', 'created_at'];
        for (const col of columns) {
            const colCheck = await pool.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = 'items' AND column_name = $1
            `, [col]);

            if (colCheck.rowCount === 0) {
                throw new Error(`CRITICAL: Missing required column '${col}' in 'items' table.`);
            }
            console.log(`✅ Column '${col}' [${colCheck.rows[0].data_type}] verified.`);
        }

        console.log('\n🚀 Audit Complete: Database schema is healthy and compatibility contract is intact.');
        process.exit(0);

    } catch (err) {
        console.error('\n❌ AUDIT FAILED:', err.message);
        process.exit(1);
    }
}

runAudit();
