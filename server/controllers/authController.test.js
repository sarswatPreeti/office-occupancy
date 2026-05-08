import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAuthControllers } from './authController.js';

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

describe('auth controllers', () => {
  it('creates an employee profile after Firebase phone verification', async () => {
    let createdProfile;
    const controllers = createAuthControllers({
      verifyFirebaseToken: async (token) => {
        assert.equal(token, 'firebase-id-token');
        return {
          uid: 'firebase-user-1',
          phone_number: '+919000000010',
        };
      },
      getUserByMobileAndEmpId: async () => null,
      upsertUserProfile: async (profile) => {
        createdProfile = profile;
        return {
          docId: profile.id,
          ...profile,
        };
      },
    });
    const req = {
      body: {
        idToken: 'firebase-id-token',
        name: 'Meera Shah',
        mobile: '+919000000010',
        employee_id: 'EMP010',
      },
    };
    const res = createResponse();

    await controllers.signupController(req, res, assert.fail);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(createdProfile, {
      id: 'firebase-user-1',
      name: 'Meera Shah',
      employee_id: 'EMP010',
      mobile: '+919000000010',
      role: 'employee',
      isActive: true,
    });
    assert.deepEqual(res.body, {
      token: 'firebase-id-token',
      user: {
        name: 'Meera Shah',
        employee_id: 'EMP010',
        role: 'employee',
      },
    });
  });

  it('logs in an existing active user with a Firebase ID token', async () => {
    const controllers = createAuthControllers({
      verifyFirebaseToken: async () => ({
        uid: 'firebase-user-1',
        phone_number: '+919000000001',
      }),
      getUserByMobileAndEmpId: async (mobile, employeeId) => ({
        docId: 'emp-001',
        id: 'emp-001',
        name: 'Asha Mehta',
        employee_id: employeeId,
        mobile,
        role: 'employee',
        isActive: true,
      }),
      upsertUserProfile: async () => assert.fail('login should not create a user profile'),
    });
    const req = {
      body: {
        idToken: 'firebase-id-token',
        mobile: '+919000000001',
        employee_id: 'EMP001',
      },
    };
    const res = createResponse();

    await controllers.loginController(req, res, assert.fail);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      token: 'firebase-id-token',
      user: {
        name: 'Asha Mehta',
        employee_id: 'EMP001',
        role: 'employee',
      },
    });
  });

  it('rejects Firebase tokens whose phone number does not match the request', async () => {
    const controllers = createAuthControllers({
      verifyFirebaseToken: async () => ({
        uid: 'firebase-user-1',
        phone_number: '+919000000999',
      }),
      getUserByMobileAndEmpId: async () => assert.fail('user lookup should not run for mismatched phones'),
      upsertUserProfile: async () => assert.fail('profile should not be created for mismatched phones'),
    });
    const req = {
      body: {
        idToken: 'firebase-id-token',
        name: 'Meera Shah',
        mobile: '+919000000010',
        employee_id: 'EMP010',
      },
    };
    const res = createResponse();

    await controllers.signupController(req, res, assert.fail);

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, {
      error: 'Firebase phone number does not match submitted mobile number',
    });
  });

  it('rejects login for users that are not registered in Firestore', async () => {
    const controllers = createAuthControllers({
      verifyFirebaseToken: async () => ({
        uid: 'firebase-user-1',
        phone_number: '+919000000404',
      }),
      getUserByMobileAndEmpId: async () => null,
      upsertUserProfile: async () => assert.fail('login should not create a user profile'),
    });
    const req = {
      body: {
        idToken: 'firebase-id-token',
        mobile: '+919000000404',
        employee_id: 'EMP404',
      },
    };
    const res = createResponse();

    await controllers.loginController(req, res, assert.fail);

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { error: 'Invalid mobile or employee ID' });
  });

  it('acknowledges logout without changing Firebase token state', async () => {
    const controllers = createAuthControllers();
    const res = createResponse();

    await controllers.logoutController({}, res, assert.fail);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'Logged out',
    });
  });
});
