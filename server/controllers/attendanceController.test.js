import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAttendanceControllers } from './attendanceController.js';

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

function createUser(role = 'employee') {
  return {
    userId: 'emp-001',
    employeeId: 'EMP001',
    name: 'Asha Mehta',
    role,
  };
}

describe('attendance controllers', () => {
  it('creates a pending attendance record when the user has no open check-in today', async () => {
    let createdRecord;
    const controllers = createAttendanceControllers({
      getOpenAttendanceForUserByDate: async () => null,
      createAttendanceRecord: async (record) => {
        createdRecord = record;
        return { docId: 'attendance-1', ...record };
      },
      now: () => new Date('2026-05-08T09:00:00.000Z'),
    });
    const req = { user: createUser() };
    const res = createResponse();

    await controllers.checkIn(req, res, assert.fail);

    assert.equal(res.statusCode, 200);
    assert.equal(createdRecord.user_id, 'emp-001');
    assert.equal(createdRecord.employee_id, 'EMP001');
    assert.equal(createdRecord.status, 'pending');
    assert.equal(createdRecord.desk_id, null);
    assert.equal(createdRecord.allowDeskSelection, false);
    assert.equal(createdRecord.check_in.toISOString(), '2026-05-08T09:00:00.000Z');
    assert.deepEqual(res.body, {
      attendanceId: 'attendance-1',
      message: 'Check-in submitted, awaiting admin approval',
    });
  });

  it('blocks duplicate open check-ins for the same day', async () => {
    const controllers = createAttendanceControllers({
      getOpenAttendanceForUserByDate: async () => ({ docId: 'attendance-1', check_out: null }),
      createAttendanceRecord: async () => assert.fail('duplicate check-in should not create a record'),
      now: () => new Date('2026-05-08T09:00:00.000Z'),
    });
    const req = { user: createUser() };
    const res = createResponse();

    await controllers.checkIn(req, res, assert.fail);

    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, { error: 'You are already checked in today' });
  });

  it('checks out the open attendance record and releases the assigned desk', async () => {
    const checkouts = [];
    const controllers = createAttendanceControllers({
      getOpenAttendanceForUserByDate: async () => ({
        docId: 'attendance-1',
        user_id: 'emp-001',
        desk_id: 'A1',
      }),
      checkoutAttendanceAndReleaseDesk: async (attendance, checkoutTime) => checkouts.push({ attendance, checkoutTime }),
      now: () => new Date('2026-05-08T18:00:00.000Z'),
    });
    const req = { user: createUser() };
    const res = createResponse();

    await controllers.checkOut(req, res, assert.fail);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(checkouts, [
      {
        attendance: {
          docId: 'attendance-1',
          user_id: 'emp-001',
          desk_id: 'A1',
        },
        checkoutTime: new Date('2026-05-08T18:00:00.000Z'),
      },
    ]);
    assert.deepEqual(res.body, { message: 'Checked out successfully' });
  });

  it('returns the current user attendance status flags', async () => {
    const controllers = createAttendanceControllers({
      getAttendanceForUserByDate: async () => ({
        docId: 'attendance-1',
        status: 'approved',
        check_in: new Date('2026-05-08T09:00:00.000Z'),
        check_out: null,
        desk_id: 'A1',
      }),
      now: () => new Date('2026-05-08T10:00:00.000Z'),
    });
    const req = { user: createUser() };
    const res = createResponse();

    await controllers.getMyStatus(req, res, assert.fail);

    assert.deepEqual(res.body, {
      success: true,
      data: {
        attendanceId: 'attendance-1',
        status: 'approved',
        check_in: '2026-05-08T09:00:00.000Z',
        check_out: null,
        desk_id: 'A1',
        allowDeskSelection: false,
        canCheckIn: false,
        canCheckOut: true,
      },
    });
  });

  it('returns all attendance rows for admins with user and desk labels', async () => {
    const controllers = createAttendanceControllers({
      getAttendanceByDate: async (date) => {
        assert.equal(date.toISOString(), '2026-05-01T00:00:00.000Z');
        return [
          {
            docId: 'attendance-1',
            user_id: 'emp-001',
            employee_id: 'EMP001',
            status: 'pending',
            check_in: new Date('2026-05-01T09:00:00.000Z'),
            check_out: null,
            desk_id: 'A1',
          },
        ];
      },
      getUserById: async () => ({ name: 'Asha Mehta', employee_id: 'EMP001' }),
      getDeskById: async () => ({ label: 'A1' }),
    });
    const req = { query: { date: '2026-05-01' }, user: createUser('admin') };
    const res = createResponse();

    await controllers.getAdminAttendance(req, res, assert.fail);

    assert.deepEqual(res.body, {
      success: true,
      data: {
        attendance: [
          {
            attendanceId: 'attendance-1',
            user_id: 'emp-001',
            name: 'Asha Mehta',
            employee_id: 'EMP001',
            status: 'pending',
            desk: 'A1',
            desk_id: 'A1',
            check_in: '2026-05-01T09:00:00.000Z',
            check_out: null,
          },
        ],
      },
    });
  });

  it('returns the current employee attendance history with desk labels', async () => {
    const controllers = createAttendanceControllers({
      getAttendanceHistoryForUser: async (userId, limit) => {
        assert.equal(userId, 'emp-001');
        assert.equal(limit, 10);
        return [
          {
            docId: 'attendance-1',
            user_id: 'emp-001',
            employee_id: 'EMP001',
            status: 'approved',
            date: new Date('2026-05-08T00:00:00.000Z'),
            check_in: new Date('2026-05-08T09:00:00.000Z'),
            check_out: new Date('2026-05-08T17:00:00.000Z'),
            desk_id: 'A1',
          },
        ];
      },
      getDeskById: async () => ({ label: 'A1' }),
    });
    const req = { query: { limit: '10' }, user: createUser() };
    const res = createResponse();

    await controllers.getMyHistory(req, res, assert.fail);

    assert.deepEqual(res.body, {
      success: true,
      data: {
        attendance: [
          {
            attendanceId: 'attendance-1',
            date: '2026-05-08T00:00:00.000Z',
            status: 'approved',
            desk: 'A1',
            desk_id: 'A1',
            check_in: '2026-05-08T09:00:00.000Z',
            check_out: '2026-05-08T17:00:00.000Z',
          },
        ],
      },
    });
  });

  it('approves attendance and allows desk selection', async () => {
    const updates = [];
    const controllers = createAttendanceControllers({
      updateAttendance: async (docId, data) => updates.push({ docId, data }),
    });
    const req = { params: { attendanceId: 'attendance-1' }, user: createUser('admin') };
    const res = createResponse();

    await controllers.approveAttendance(req, res, assert.fail);

    assert.deepEqual(updates, [
      {
        docId: 'attendance-1',
        data: { status: 'approved', allowDeskSelection: true },
      },
    ]);
    assert.deepEqual(res.body, { message: 'Attendance approved' });
  });

  it('rejects attendance', async () => {
    const updates = [];
    const controllers = createAttendanceControllers({
      updateAttendance: async (docId, data) => updates.push({ docId, data }),
    });
    const req = { params: { attendanceId: 'attendance-1' }, user: createUser('admin') };
    const res = createResponse();

    await controllers.rejectAttendance(req, res, assert.fail);

    assert.deepEqual(updates, [
      {
        docId: 'attendance-1',
        data: { status: 'rejected', allowDeskSelection: false },
      },
    ]);
    assert.deepEqual(res.body, { message: 'Attendance rejected' });
  });
});
