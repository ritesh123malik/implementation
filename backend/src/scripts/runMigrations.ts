/**
 * runMigrations.ts
 * Runs all SQL migration files in `./migrations/` in alphabetical order.
 * Safe to run multiple times — uses IF NOT EXISTS in all DDL statements.
 *
 * Usage:
 *   npm run migrate:dev         (via ts-node during development)
 *   npm run migrate             (via compiled dist/ in production)
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { config } from '../config';

async function runMigrations() {
  const pool = new Pool({ connectionString: config.DATABASE_URL });
  const migrationsDir = path.join(__dirname, '../../migrations');

  console.log('🔄 Running database migrations...');
  console.log(`   Migrations dir: ${migrationsDir}`);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort(); // alphabetical = 001, 002, 003 order

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    console.log(`   ▶ Running: ${file}`);
    try {
      await pool.query(sql);
      console.log(`   ✅ Done: ${file}`);
    } catch (err) {
      console.error(`   ❌ Failed: ${file}`, err);
      await pool.end();
      process.exit(1);
    }
  }

  await pool.end();
  console.log('✅ All migrations completed successfully.');
}

runMigrations().catch((err) => {
  console.error('Migration runner error:', err);
  process.exit(1);
});
