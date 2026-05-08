import { createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const requiredFirebaseEnvVars = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];

function normalizePrivateKey(privateKey) {
  return privateKey?.replace(/\\n/g, '\n').trim();
}

function assertValidPrivateKey(privateKey) {
  try {
    createPrivateKey(privateKey);
  } catch {
    throw new Error(
      'FIREBASE_PRIVATE_KEY must be a valid PEM private key from a Firebase service account JSON file. Replace the placeholder value in server/.env with the full private_key value.'
    );
  }
}

function readServiceAccountFile(filePath) {
  const resolvedPath = resolve(filePath);

  try {
    return JSON.parse(readFileSync(resolvedPath, 'utf8'));
  } catch (error) {
    throw new Error(`Failed to read Firebase service account JSON at ${resolvedPath}: ${error.message}`);
  }
}

function readServiceAccountBase64(encodedServiceAccount) {
  try {
    const decodedServiceAccount = Buffer.from(encodedServiceAccount, 'base64').toString('utf8');

    return JSON.parse(decodedServiceAccount);
  } catch (error) {
    throw new Error(`Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON_BASE64: ${error.message}`);
  }
}

function buildCredentialFromServiceAccount(serviceAccount) {
  const privateKey = normalizePrivateKey(serviceAccount.private_key);
  assertValidPrivateKey(privateKey);

  return {
    projectId: serviceAccount.project_id,
    clientEmail: serviceAccount.client_email,
    privateKey,
  };
}

export function buildFirebaseCredential(env = process.env) {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64) {
    return buildCredentialFromServiceAccount(readServiceAccountBase64(env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64));
  }

  const serviceAccountPath = env.FIREBASE_SERVICE_ACCOUNT_PATH || env.GOOGLE_APPLICATION_CREDENTIALS;

  if (serviceAccountPath) {
    return buildCredentialFromServiceAccount(readServiceAccountFile(serviceAccountPath));
  }

  const missingVars = requiredFirebaseEnvVars.filter((key) => !env[key]);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing Firebase Admin env vars: ${missingVars.join(', ')}. Add them to server/.env before running Firebase scripts.`
    );
  }

  const privateKey = normalizePrivateKey(env.FIREBASE_PRIVATE_KEY);
  assertValidPrivateKey(privateKey);

  return {
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  };
}
