import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDeskControllers } from './deskController.js';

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

function createUser() {
  return {
    userId: 'emp-001',
    employeeId: 'EMP001',
    name: 'Asha Mehta',
    role: 'employee',
  };
}

describe('desk controllers', () => {
  it('returns all desks with occupied user names', async () => {
    const controllers = createDeskControllers({
      getAllDesksWithOccupants: async () => [
        { id: 'A1', label: 'A1', status: 'free', occupiedBy: null },
        { id: 'A2', label: 'A2', status: 'occupied', occupiedBy: 'Asha Mehta' },
      ],
    });
    const req = { user: createUser() };
    const res = createResponse();

    await controllers.getDesks(req, res, assert.fail);

    assert.deepEqual(res.body, [
      { id: 'A1', label: 'A1', status: 'free', occupiedBy: null },
      { id: 'A2', label: 'A2', status: 'occupied', occupiedBy: 'Asha Mehta' },
    ]);
  });

  it('selects a free desk for a user with approved attendance', async () => {
    let selectedDesk;
    const controllers = createDeskControllers({
      selectDeskForUser: async ({ deskId, userId, date }) => {
        selectedDesk = { deskId, userId, date };
        return { id: deskId, label: 'A1' };
      },
      now: () => new Date('2026-05-08T10:00:00.000Z'),
    });
    const req = {
      body: { deskId: 'A1' },
      user: createUser(),
    };
    const res = createResponse();

    await controllers.selectDesk(req, res, assert.fail);

    assert.deepEqual(selectedDesk, {
      deskId: 'A1',
      userId: 'emp-001',
      date: new Date('2026-05-08T10:00:00.000Z'),
    });
    assert.deepEqual(res.body, {
      success: true,
      desk: {
        id: 'A1',
        label: 'A1',
      },
    });
  });

  it('validates deskId before selecting a desk', async () => {
    const controllers = createDeskControllers({
      selectDeskForUser: async () => assert.fail('desk selection should not run without deskId'),
    });
    const req = {
      body: {},
      user: createUser(),
    };
    const res = createResponse();

    await controllers.selectDesk(req, res, assert.fail);

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { error: 'Desk ID is required' });
  });

  it('maps desk selection validation failures to 409 responses', async () => {
    const controllers = createDeskControllers({
      selectDeskForUser: async () => {
        throw new Error('User already has a desk assigned today');
      },
    });
    const req = {
      body: { deskId: 'A1' },
      user: createUser(),
    };
    const res = createResponse();

    await controllers.selectDesk(req, res, assert.fail);

    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, { error: 'User already has a desk assigned today' });
  });
});
