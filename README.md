# LNMIIT Lost & Found

A comprehensive lost and found management system for the LNMIIT campus.

## Overview
This project provides a centralized platform for students and staff to report lost items and list found items. It features a modern React frontend, a robust Node.js/Express backend with PostgreSQL, and intelligent features like OCR for item identification and an AI-powered assistant.

## Features
- **Centralized Feed**: Real-time listing of lost and found items.
- **Secure Authentication**: Integration with Firebase Auth for campus-wide security.
- **Reporting System**: Easy-to-use forms with image upload support (Cloudinary).
- **OCR Integration**: Automatic text extraction from images (ID cards, etc.) using Tesseract.js.
- **AI Assistant**: Groq-powered AI for answering student queries.
- **Admin Dashboard**: Advanced tools for campus administrators to manage reports and broadcast announcements.
- **Performance**: Redis-backed job queues (BullMQ) for reliable email sending and OCR processing.

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS, Firebase.
- **Backend**: Node.js, Express, PostgreSQL, Redis, BullMQ.
- **Storage**: Cloudinary (Images).
- **Email**: SendGrid.
- **AI**: Groq (Llama-3).

## Development Setup

### 🛠 Production Hardening & Security

The following security measures have been implemented for the production launch:

1.  **Environment Variables**: All secrets are moved to `.env`. Ensure `.env` contains all keys from `.env.example`.
2.  **Authentication**: Powered by Firebase Admin SDK. All "Backdoors" and stress-test bypasses have been removed.
3.  **Rate Limiting**:
    - Global IP limiting.
    - Auth-specific limits (Registration: 5/hr, Login: 10/15min).
    - User-keyed limits for heavy actions (Reporting, Claiming).
4.  **Input Sanitization**: All user-provided text is sanitized using `isomorphic-dompurify` to prevent XSS.
5.  **Security Headers**: Strict CSP, HSTS, and Frame Protection enabled via `helmet`.
6.  **Email Prefs**: Users can opt-out of notifications in their profile settings.

## 🚀 Deployment Checklist

1. [ ] Run migrations: `npm run migrate` (ensure `009_add_email_opt_out.sql` is applied).
2. [ ] Set `NODE_ENV=production`.
3. [ ] Configure `FRONTEND_URL` to the production domain.
4. [ ] Verify `DATABASE_URL` and `REDIS_URL`.

### Frontend
1. `cd frontend`
2. `npm install`
3. `npm run dev`

## License
MIT
