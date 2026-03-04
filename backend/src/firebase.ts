import admin from 'firebase-admin';
import { config } from './config';

// Strip literal "\n" sequences written to env files and convert to real newlines
const privateKey = config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: config.FIREBASE_PROJECT_ID,
      clientEmail: config.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
  });
  console.log('✅ Firebase Admin SDK initialized for project:', config.FIREBASE_PROJECT_ID);
}

export const firebaseAdmin = admin;
export const firebaseAuth = admin.auth();
