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

### Prerequisites
- Node.js (v18+)
- PostgreSQL
- Redis

### Backend
1. `cd backend`
2. `npm install`
3. Create a `.env` file based on `.env.example`.
4. `npm run migrate`
5. `npm run dev`

### Frontend
1. `cd frontend`
2. `npm install`
3. `npm run dev`

## License
MIT
