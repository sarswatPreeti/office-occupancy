import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { createFirebaseClientConfig, getMissingFirebaseClientEnvVars } from './firebaseConfig.js';

export const firebaseConfig = createFirebaseClientConfig(import.meta.env);
export const missingFirebaseClientEnvVars = getMissingFirebaseClientEnvVars(firebaseConfig);

let firebaseApp;
let firebaseAuth;
let firebaseDb;

function assertFirebaseClientConfig() {
  if (missingFirebaseClientEnvVars.length > 0) {
    throw new Error(`Missing Firebase client config: ${missingFirebaseClientEnvVars.join(', ')}`);
  }
}

export function getFirebaseApp() {
  assertFirebaseClientConfig();

  if (!firebaseApp) {
    firebaseApp = getApps()[0] || initializeApp(firebaseConfig);
  }

  return firebaseApp;
}

export function getFirebaseAuth() {
  if (!firebaseAuth) {
    firebaseAuth = getAuth(getFirebaseApp());
  }

  return firebaseAuth;
}

export function getFirebaseDb() {
  if (!firebaseDb) {
    firebaseDb = getFirestore(getFirebaseApp());
  }

  return firebaseDb;
}
