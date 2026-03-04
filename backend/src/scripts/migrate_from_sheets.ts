/**
 * migrate_from_sheets.ts
 * One-time script to import historical data from a Google Sheets CSV export.
 *
 * HOW TO USE:
 * 1. Open your Google Sheet
 * 2. File → Download → Comma-separated values (.csv)
 * 3. Place the file at ./sheets_export.csv
 * 4. Run: ts-node src/scripts/migrate_from_sheets.ts
 *
 * Expected CSV columns (from GAS GET response):
 *   type, item, desc, email, date, image, lat, lng, status
 *
 * The script is idempotent — duplicate rows (same email+item+date) are skipped.
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { config } from '../config';

interface SheetRow {
    type: string;
    item: string;
    desc: string;
    email: string;
    date: string;
    image: string;
    lat: string;
    lng: string;
    status: string;
}

function parseCSV(content: string): SheetRow[] {
  const lines = content.trim().split('\n');
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));

  return lines.slice(1).map((line) => {
    // Simple CSV parse — handles quoted values
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (const char of line) {
      if (char === '"') { inQuotes = !inQuotes; }
      else if (char === ',' && !inQuotes) { values.push(current.trim()); current = ''; }
      else { current += char; }
    }
    values.push(current.trim());

    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
    return row as unknown as SheetRow;
  });
}

async function migrateFromSheets() {
  const pool = new Pool({ connectionString: config.DATABASE_URL });
  const csvPath = path.join(process.cwd(), 'sheets_export.csv');

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ CSV file not found at: ${csvPath}`);
    console.error('   Export your Google Sheet as CSV and place it at sheets_export.csv');
    process.exit(1);
  }

  const content = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCSV(content);

  console.log(`📊 Found ${rows.length} rows in CSV. Starting import...`);

  let imported = 0;
  let skipped = 0;
  let errors = 0;

  for (const row of rows) {
    try {
      // Extract phone from desc if present
      let description = row.desc || '';
      let phone: string | null = null;
      const phoneMatch = description.match(/Phone:\s*(\d+)/i);
      if (phoneMatch) {
        phone = phoneMatch[1];
        description = description.replace(/\s*Phone:\s*\d+/i, '').trim();
      }

      // Ensure user exists
      await pool.query(
        'INSERT INTO users (email) VALUES ($1) ON CONFLICT (email) DO NOTHING',
        [row.email]
      );

      const lat = row.lat && row.lat !== '' ? parseFloat(row.lat) : null;
      const lng = row.lng && row.lng !== '' ? parseFloat(row.lng) : null;
      const imageUrl = row.image && row.image.startsWith('http') ? row.image : null;
      const status = row.status === 'Resolved' ? 'Resolved' : 'Open';
      const createdAt = row.date ? new Date(row.date) : new Date();
      const type = ['Lost', 'Found'].includes(row.type) ? row.type : 'Lost';

      // Upsert based on unique combo of email + item + created_at
      const result = await pool.query(
        `INSERT INTO items
           (type, item, description, phone, email, reporter_uid, image_url, lat, lng, status, created_at)
         VALUES ($1, $2, $3, $4, $5, 'migrated', $6, $7, $8, $9, $10)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [type, row.item, description, phone, row.email, imageUrl, lat, lng, status, createdAt]
      );

      if (result.rowCount && result.rowCount > 0) { imported++; }
      else { skipped++; }
    } catch (err) {
      console.error(`   ❌ Error importing row: ${row.item} (${row.email})`, err);
      errors++;
    }
  }

  await pool.end();

  console.log('\n✅ Migration complete:');
  console.log(`   Imported : ${imported}`);
  console.log(`   Skipped  : ${skipped} (already existed)`);
  console.log(`   Errors   : ${errors}`);
}

migrateFromSheets().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
