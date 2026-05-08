import assert from 'node:assert/strict';
import test from 'node:test';
import { getTokenStatus, resolveProtectedRouteRedirect } from './authToken.js';

test('getTokenStatus marks expired tokens invalid', () => {
  const status = getTokenStatus('token', {
    decode: () => ({ exp: 100 }),
    now: () => 101000,
  });

  assert.deepEqual(status, {
    expired: true,
    valid: false,
    payload: { exp: 100 },
  });
});

test('resolveProtectedRouteRedirect sends employee users away from admin routes', () => {
  const redirect = resolveProtectedRouteRedirect({
    pathname: '/admin',
    role: 'employee',
    tokenStatus: { valid: true },
  });

  assert.equal(redirect, '/dashboard');
});

test('resolveProtectedRouteRedirect allows valid admin users into admin routes', () => {
  const redirect = resolveProtectedRouteRedirect({
    pathname: '/admin',
    role: 'admin',
    tokenStatus: { valid: true },
  });

  assert.equal(redirect, null);
});
