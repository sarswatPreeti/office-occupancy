import assert from 'node:assert/strict';
import test from 'node:test';
import { createErrorPayload, getHttpStatusCode } from './errorHandler.js';

test('getHttpStatusCode uses explicit HTTP status values', () => {
  assert.equal(getHttpStatusCode({ status: 403 }), 403);
  assert.equal(getHttpStatusCode({ statusCode: 404 }), 404);
});

test('getHttpStatusCode falls back to 500 for invalid status values', () => {
  assert.equal(getHttpStatusCode({ status: 200 }), 500);
  assert.equal(getHttpStatusCode({ statusCode: 700 }), 500);
});

test('createErrorPayload hides stack traces in production', () => {
  const payload = createErrorPayload(new Error('Nope'), 'production');

  assert.deepEqual(payload, {
    error: 'Nope',
  });
});

test('createErrorPayload includes stack traces outside production', () => {
  const error = new Error('Nope');
  const payload = createErrorPayload(error, 'development');

  assert.equal(payload.error, 'Nope');
  assert.equal(payload.stack, error.stack);
});
