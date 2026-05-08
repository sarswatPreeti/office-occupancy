import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAuthMiddleware, requireAdmin } from './auth.js';

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('auth middleware', () => {
  it('verifies Firebase ID tokens and attaches the Firestore user profile', async () => {
    const { verifyToken } = createAuthMiddleware({
      verifyFirebaseToken: async (token) => {
        assert.equal(token, 'firebase-id-token');
        return {
          uid: 'firebase-user-1',
          phone_number: '+919000000099',
        };
      },
      getUserByMobile: async (mobile) => {
        assert.equal(mobile, '+919000000099');
        return {
          docId: 'admin-001',
          id: 'admin-001',
          name: 'Office Admin',
          employee_id: 'ADM001',
          mobile,
          role: 'admin',
          isActive: true,
        };
      },
    });
    const req = {
      get(name) {
        return name === 'authorization' ? 'Bearer firebase-id-token' : undefined;
      },
    };
    const res = createResponse();
    let nextCalled = false;

    await verifyToken(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.user, {
      userId: 'admin-001',
      firebaseUid: 'firebase-user-1',
      name: 'Office Admin',
      employeeId: 'ADM001',
      mobile: '+919000000099',
      role: 'admin',
    });
  });

  it('rejects missing or invalid Firebase ID tokens', async () => {
    const { verifyToken } = createAuthMiddleware({
      verifyFirebaseToken: async () => {
        throw new Error('bad token');
      },
      getUserByMobile: async () => assert.fail('profile lookup should not run for invalid tokens'),
    });
    const req = {
      get() {
        return 'Bearer not-a-firebase-token';
      },
    };
    const res = createResponse();

    await verifyToken(req, res, assert.fail);

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { error: 'Invalid or expired Firebase token' });
  });

  it('rejects valid Firebase tokens without an active Firestore user profile', async () => {
    const { verifyToken } = createAuthMiddleware({
      verifyFirebaseToken: async () => ({
        uid: 'firebase-user-1',
        phone_number: '+919000000404',
      }),
      getUserByMobile: async () => null,
    });
    const req = {
      get(name) {
        return name === 'authorization' ? 'Bearer firebase-id-token' : undefined;
      },
    };
    const res = createResponse();

    await verifyToken(req, res, assert.fail);

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { error: 'User profile not found' });
  });

  it('allows admins and blocks non-admin users', () => {
    const adminReq = { user: { role: 'admin' } };
    const employeeReq = { user: { role: 'employee' } };
    const adminRes = createResponse();
    const employeeRes = createResponse();
    let nextCalled = false;

    requireAdmin(adminReq, adminRes, () => {
      nextCalled = true;
    });
    requireAdmin(employeeReq, employeeRes, assert.fail);

    assert.equal(nextCalled, true);
    assert.equal(employeeRes.statusCode, 403);
    assert.deepEqual(employeeRes.body, { error: 'Admin access required' });
  });
});
