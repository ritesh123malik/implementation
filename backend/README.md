# LNMIIT Lost & Found — Backend API

Production-grade Node.js + PostgreSQL backend replacing Google Apps Script.

## Quick Start

### Prerequisites
- Node.js 20+, Docker & Docker Compose

### 1. Configure Environment
```bash
cp .env.example .env
# Edit .env with your Firebase service account, SendGrid key, and Cloudinary secrets
```

### 2. Start with Docker (recommended)
```bash
docker-compose up --build
# App:      http://localhost:3000
# Postgres: localhost:5432
# Redis:    localhost:6379
```

### 3. Manual Setup
```bash
npm install

# Start Postgres + Redis (or configure DATABASE_URL/REDIS_URL to existing services)
npm run migrate:dev    # Run SQL migrations
npm run seed:admins    # Set admin users from .env ADMIN_EMAILS

npm run dev            # Development server with hot-reload
```

---

## API Reference

All routes require `Authorization: Bearer <firebase_id_token>` except `/api/health`.

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/api/health` | None | DB health check |
| GET | `/api/items` | User | Get all items (feed) |
| POST | `/api/items` | User | Submit a new report |
| POST | `/api/items/:id/resolve` | Admin | Mark item resolved |
| POST | `/api/users` | User | Register/update user |
| GET | `/api/users/me` | User | Get own profile + admin flag |
| POST | `/api/broadcast` | Admin | Send bulk email to all users |
| POST | `/api/upload/sign` | User | Get signed Cloudinary params |

---

## Data Migration from Google Sheets

```bash
# 1. Export your Google Sheet as CSV (File → Download → CSV)
# 2. Place it in the backend root as sheets_export.csv
# 3. Run the migration:
ts-node src/scripts/migrate_from_sheets.ts
```

---

## Frontend Changes Required (index.html)

Only **4 targeted edits** in index.html:

### 1. Update API_URL
```js
// Before:
const API_URL = "https://script.google.com/macros/s/.../exec";

// After:
const API_URL = "https://your-backend-domain.com/api";
```

### 2. Add Authorization Header to All Fetch Calls

The frontend needs to get a Firebase ID token and attach it as a Bearer header.

First, add a helper after Firebase init:
```js
async function getAuthHeaders() {
  const token = await currentUser.getIdToken();
  return { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
}
```

Update all fetch calls:
```js
// GET items (fetchData)
const res = await fetch(`${API_URL}/items`, { headers: await getAuthHeaders() });

// POST report (submitReport)  
const res = await fetch(`${API_URL}/items`, {
  method: 'POST',
  body: JSON.stringify(payload),
  headers: await getAuthHeaders()
});

// POST resolve (resolveItem)
await fetch(`${API_URL}/items/${rowIndex}/resolve`, {
  method: 'POST',
  body: JSON.stringify({ rowIndex: row, adminEmail: currentUser.email }),
  headers: await getAuthHeaders()
});

// POST user registration (handleGoogleLogin)
fetch(`${API_URL}/users`, {
  method: 'POST',
  body: JSON.stringify({ action: 'REGISTER_USER', email }),
  headers: await getAuthHeaders()
}).catch(() => {});

// POST broadcast (sendBroadcast)
await fetch(`${API_URL}/broadcast`, {
  method: 'POST',
  body: JSON.stringify({ action: 'BROADCAST', subject, message, adminEmail: currentUser.email }),
  headers: await getAuthHeaders()
});
```

### 3. Admin Tab: Use /api/users/me instead of client list
```js
// After login, check is_admin from server:
const meRes = await fetch(`${API_URL}/users/me`, { headers: await getAuthHeaders() });
const me = await meRes.json();
if (me.is_admin) document.getElementById('tab-admin').classList.remove('hidden-ui');

// Remove the hardcoded ADMIN_EMAILS array (or set to [])
const ADMIN_EMAILS = [];
```

### 4. Signed Image Uploads (replaces unsigned preset)
```js
// In submitReport(), before the Cloudinary fetch:
const signRes = await fetch(`${API_URL}/upload/sign`, {
  method: 'POST', body: JSON.stringify({}), headers: await getAuthHeaders()
});
const { signature, timestamp, api_key, cloud_name, folder } = await signRes.json();

// Then upload to Cloudinary with signature:
const formData = new FormData();
formData.append('file', fileInput.files[0]);
formData.append('signature', signature);
formData.append('timestamp', timestamp);
formData.append('api_key', api_key);
formData.append('folder', folder);

const uploadRes = await fetch(
  `https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`,
  { method: 'POST', body: formData }
);
const uploadData = await uploadRes.json();
imageUrl = uploadData.secure_url;
```

---

## Running Tests
```bash
npm test                  # Unit tests
npm run test:integration  # Integration tests (requires DB)
```

---

## Production Deployment

```bash
# Build
docker build -t lnmiit-lostandfound-api:latest .

# Run (with external managed Postgres + Redis)
docker run -p 3000:3000 --env-file .env lnmiit-lostandfound-api:latest
```

### Recommended Platforms
- **Railway** — one-click Postgres + Redis add-ons, GitHub auto-deploy
- **Render** — free tier available, managed Postgres
- **DigitalOcean App Platform** — with managed DB cluster

---

## Security Notes

- Firebase ID tokens are verified server-side on every request
- Admin status stored in PostgreSQL, not in client-side JS
- Cloudinary uploads use signed params (API secret never exposed)
- Rate limiting: 10 reports/hr, 120 feed reads/min, 5 broadcasts/day
- SQL injection: all queries use parameterized statements (pg library)
- CORS: locked to `FRONTEND_URL` in production
- Helmet: security headers on all responses
