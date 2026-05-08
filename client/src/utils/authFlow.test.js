import assert from 'node:assert/strict';
import test from 'node:test';
import { getAccountTypeOptions, getLoginDestination, getSignupRoleStatus } from './authFlow.js';

test('getLoginDestination sends admin users to the admin dashboard', () => {
  assert.deepEqual(getLoginDestination({ role: 'admin' }, 'admin'), {
    path: '/admin',
  });
});

test('getLoginDestination blocks admin-intent login for employee profiles', () => {
  assert.deepEqual(getLoginDestination({ role: 'employee' }, 'admin'), {
    error: 'This profile is not an admin. Use the admin mobile number and admin employee ID.',
  });
});

test('getLoginDestination sends employee users to the employee dashboard', () => {
  assert.deepEqual(getLoginDestination({ role: 'employee' }, 'employee'), {
    path: '/dashboard',
  });
});

test('getSignupRoleStatus allows employee signup only', () => {
  assert.deepEqual(getSignupRoleStatus('employee'), {
    allowed: true,
    message: 'Employee accounts can be created after phone verification.',
  });
});

test('getSignupRoleStatus blocks admin self signup', () => {
  assert.deepEqual(getSignupRoleStatus('admin'), {
    allowed: false,
    message: 'Admin accounts are created by office administrators only.',
  });
});

test('getAccountTypeOptions includes admins only on login', () => {
  assert.deepEqual(getAccountTypeOptions('login'), ['employee', 'admin']);
  assert.deepEqual(getAccountTypeOptions('signup'), ['employee']);
});
