import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, it } from 'node:test';
import { buildFirebaseCredential } from './firebaseConfig.js';

function createValidPrivateKeyEnv() {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const pem = privateKey.export({
    format: 'pem',
    type: 'pkcs8',
  });

  return {
    FIREBASE_PROJECT_ID: 'office-demo',
    FIREBASE_CLIENT_EMAIL: 'firebase-adminsdk@example.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: pem.replace(/\n/g, '\\n'),
  };
}

describe('firebase service configuration', () => {
  it('reports missing Firebase service account env vars before Admin SDK initialization', () => {
    assert.throws(
      () => buildFirebaseCredential({}),
      /Missing Firebase Admin env vars: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY/
    );
  });

  it('normalizes escaped private key newlines', () => {
    const credential = buildFirebaseCredential(createValidPrivateKeyEnv());

    assert.equal(credential.projectId, 'office-demo');
    assert.equal(credential.clientEmail, 'firebase-adminsdk@example.iam.gserviceaccount.com');
    assert.equal(credential.privateKey.includes('\\n'), false);
    assert.equal(credential.privateKey.includes('\n'), true);
  });

  it('reports placeholder or invalid Firebase private keys clearly', () => {
    assert.throws(
      () =>
        buildFirebaseCredential({
          FIREBASE_PROJECT_ID: 'office-demo',
          FIREBASE_CLIENT_EMAIL: 'firebase-adminsdk@example.iam.gserviceaccount.com',
          FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n',
        }),
      /FIREBASE_PRIVATE_KEY must be a valid PEM private key from a Firebase service account JSON file/
    );
  });

  it('can load credentials from a Firebase service account JSON file', () => {
    const env = createValidPrivateKeyEnv();
    const directory = mkdtempSync(join(tmpdir(), 'office-occupancy-firebase-'));
    const serviceAccountPath = join(directory, 'service-account.json');

    try {
      writeFileSync(
        serviceAccountPath,
        JSON.stringify({
          project_id: env.FIREBASE_PROJECT_ID,
          client_email: env.FIREBASE_CLIENT_EMAIL,
          private_key: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        })
      );

      const credential = buildFirebaseCredential({
        FIREBASE_SERVICE_ACCOUNT_PATH: serviceAccountPath,
      });

      assert.equal(credential.projectId, env.FIREBASE_PROJECT_ID);
      assert.equal(credential.clientEmail, env.FIREBASE_CLIENT_EMAIL);
      assert.equal(credential.privateKey.includes('\\n'), false);
      assert.equal(credential.privateKey.includes('\n'), true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('can load credentials from a base64 encoded Firebase service account JSON env var', () => {
    const env = createValidPrivateKeyEnv();
    const serviceAccountJson = JSON.stringify({
      project_id: env.FIREBASE_PROJECT_ID,
      client_email: env.FIREBASE_CLIENT_EMAIL,
      private_key: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
    const credential = buildFirebaseCredential({
      FIREBASE_SERVICE_ACCOUNT_JSON_BASE64: Buffer.from(serviceAccountJson, 'utf8').toString('base64'),
    });

    assert.equal(credential.projectId, env.FIREBASE_PROJECT_ID);
    assert.equal(credential.clientEmail, env.FIREBASE_CLIENT_EMAIL);
    assert.equal(credential.privateKey.includes('\\n'), false);
    assert.equal(credential.privateKey.includes('\n'), true);
  });
});
