import admin from 'firebase-admin';
import { config } from './config';

// Strip literal "\n" sequences written to env files and convert to real newlines
const privateKey = config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n');

try {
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
} catch (err) {
  console.warn('⚠️ Firebase initialization failed (using placeholder credentials). Mocking Auth for stress test...');
}

export const firebaseAdmin = admin;
// Mock auth if initialization failed or if verified specifically
export const firebaseAuth = (() => {
  try {
    return admin.auth();
  } catch {
    return {
      verifyIdToken: async (_token: string) => {
        throw new Error('Firebase Auth not available and Mock Auth disabled');
      }
    } as any;
  }
})();
