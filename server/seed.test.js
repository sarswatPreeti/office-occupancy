import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';

describe('seed script', () => {
  it('prints a concise setup error when Firebase env vars are missing', () => {
    const env = { ...process.env };

    delete env.FIREBASE_PROJECT_ID;
    delete env.FIREBASE_CLIENT_EMAIL;
    delete env.FIREBASE_PRIVATE_KEY;
    delete env.FIREBASE_SERVICE_ACCOUNT_PATH;
    delete env.GOOGLE_APPLICATION_CREDENTIALS;
    env.DOTENV_CONFIG_PATH = 'missing-test.env';

    const result = spawnSync(process.execPath, ['seed.js'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env,
    });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Seed failed: Missing Firebase Admin env vars/);
    assert.doesNotMatch(result.stderr, /at buildFirebaseCredential/);
  });
});
