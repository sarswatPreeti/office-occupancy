import assert from 'node:assert/strict';
import test from 'node:test';
import { getAppNavItems, getUserInitials } from './navigation.js';

test('getAppNavItems gives employees their allowed app pages', () => {
  assert.deepEqual(getAppNavItems('employee'), [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Desk Selection', path: '/desks' },
    { label: 'Me', path: '/me' },
  ]);
});

test('getAppNavItems gives admins admin page plus profile access', () => {
  assert.deepEqual(getAppNavItems('admin'), [
    { label: 'Admin Dashboard', path: '/admin' },
    { label: 'Me', path: '/me' },
  ]);
});

test('getUserInitials creates compact initials from user names', () => {
  assert.equal(getUserInitials({ name: 'Asha Mehta' }), 'AM');
  assert.equal(getUserInitials({ name: 'Office Admin' }), 'OA');
  assert.equal(getUserInitials({ employee_id: 'EMP001' }), 'EM');
});
