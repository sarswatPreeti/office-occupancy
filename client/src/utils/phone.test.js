import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizePhoneNumber } from './phone.js';

describe('phone utilities', () => {
  it('normalizes common Indian mobile formats to E.164', () => {
    assert.equal(normalizePhoneNumber('9876543210'), '+919876543210');
    assert.equal(normalizePhoneNumber('91 98765 43210'), '+919876543210');
    assert.equal(normalizePhoneNumber('+91 98765 43210'), '+919876543210');
    assert.equal(normalizePhoneNumber('+91-98765-43210'), '+919876543210');
  });

  it('keeps valid international E.164 numbers compact', () => {
    assert.equal(normalizePhoneNumber('+1 (555) 123-4567'), '+15551234567');
  });

  it('rejects phone numbers Firebase cannot use', () => {
    assert.throws(() => normalizePhoneNumber('12345'), /Enter a valid mobile number/);
    assert.throws(() => normalizePhoneNumber(''), /Enter a valid mobile number/);
  });
});
