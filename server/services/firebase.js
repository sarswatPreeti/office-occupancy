import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { buildFirebaseCredential } from './firebaseConfig.js';

function initializeFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  return initializeApp({
    credential: cert(buildFirebaseCredential()),
  });
}

export const firebaseApp = initializeFirebaseAdmin();
export const db = getFirestore(firebaseApp);
export const firebaseAuth = getAuth(firebaseApp);
