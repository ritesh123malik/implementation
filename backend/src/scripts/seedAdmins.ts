/**
 * seedAdmins.ts
 * Ensures all emails in ADMIN_EMAILS env var have is_admin=true in the DB.
 * Safe to run multiple times (idempotent UPDATE).
 *
 * Usage:
 *   npm run seed:admins
 */

import 'dotenv/config';
import { Pool } from 'pg';
import { config } from '../config';

async function seedAdmins() {
  const pool = new Pool({ connectionString: config.DATABASE_URL });

  console.log('🌱 Seeding admin users...');
  console.log(`   Admin emails: ${config.ADMIN_EMAILS.join(', ')}`);

  for (const email of config.ADMIN_EMAILS) {
    await pool.query(
      `INSERT INTO users (email, is_admin)
       VALUES ($1, TRUE)
       ON CONFLICT (email) DO UPDATE SET is_admin = TRUE`,
      [email]
    );
    console.log(`   ✅ Admin set: ${email}`);
  }

  await pool.end();
  console.log('✅ Admin seed complete.');
}

seedAdmins().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
