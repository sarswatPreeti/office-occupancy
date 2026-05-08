import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFirebaseClientConfig, getMissingFirebaseClientEnvVars } from './firebaseConfig.js';

describe('firebase client config', () => {
  it('reports missing required Firebase web env vars without initializing Firebase Auth', () => {
    const config = createFirebaseClientConfig({});

    assert.deepEqual(getMissingFirebaseClientEnvVars(config), [
      'VITE_FIREBASE_API_KEY',
      'VITE_FIREBASE_AUTH_DOMAIN',
      'VITE_FIREBASE_PROJECT_ID',
      'VITE_FIREBASE_APP_ID',
    ]);
  });

  it('accepts a complete Firebase web config', () => {
    const config = createFirebaseClientConfig({
      VITE_FIREBASE_API_KEY: 'web-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'office-occupancy.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'office-occupancy',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });

    assert.deepEqual(getMissingFirebaseClientEnvVars(config), []);
    assert.equal(config.apiKey, 'web-api-key');
    assert.equal(config.authDomain, 'office-occupancy.firebaseapp.com');
  });
});
