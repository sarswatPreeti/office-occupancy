import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getFirebaseAuthErrorMessage } from './firebaseAuthErrors.js';

describe('Firebase Auth error messages', () => {
  it('explains billing-not-enabled with the required Firebase Console action', () => {
    assert.equal(
      getFirebaseAuthErrorMessage({ code: 'auth/billing-not-enabled' }),
      'Firebase Phone Auth SMS requires billing to be enabled for this project. Enable billing/Blaze in Firebase Console, or use a Firebase test phone number.'
    );
  });

  it('keeps useful server errors ahead of generic Firebase messages', () => {
    assert.equal(
      getFirebaseAuthErrorMessage({
        response: {
          data: {
            error: 'Invalid mobile or employee ID',
          },
        },
        code: 'auth/invalid-verification-code',
      }),
      'Invalid mobile or employee ID'
    );
  });

  it('falls back to Firebase error message or a default', () => {
    assert.equal(
      getFirebaseAuthErrorMessage({ message: 'Firebase: Error (auth/too-many-requests).' }),
      'Firebase: Error (auth/too-many-requests).'
    );
    assert.equal(getFirebaseAuthErrorMessage(null, 'Unable to continue'), 'Unable to continue');
  });
});
