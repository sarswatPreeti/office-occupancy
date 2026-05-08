import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assignDesk,
  checkoutAttendanceAndReleaseDesk,
  createAttendanceRecord,
  getAllDesksWithOccupants,
  getAttendanceForUserByDate,
  getFreeDesks,
  getOpenAttendanceForUserByDate,
  getTodaysAttendance,
  getUserByMobile,
  getUserByMobileAndEmpId,
  releaseDesk,
  selectDeskForUser,
  updateAttendance,
  upsertUserProfile,
} from './firebaseCollections.js';

class FakeDocSnapshot {
  constructor(id, data, exists = true) {
    this.id = id;
    this.exists = exists;
    this.dataValue = data;
  }

  data() {
    return this.dataValue;
  }
}

class FakeDocRef {
  constructor(id, snapshot) {
    this.id = id;
    this.snapshot = snapshot || new FakeDocSnapshot(id, {}, true);
    this.updates = [];
    this.sets = [];
  }

  async set(data, options) {
    this.sets.push(data);
    this.setOptions = options;
  }

  async update(data) {
    this.updates.push(data);
  }

  async get() {
    return this.snapshot;
  }
}

class FakeQuery {
  constructor(snapshot) {
    this.snapshot = snapshot;
    this.filters = [];
    this.orders = [];
    this.limitValue = null;
  }

  where(field, operator, value) {
    this.filters.push({ field, operator, value });
    return this;
  }

  orderBy(field, direction = 'asc') {
    this.orders.push({ field, direction });
    return this;
  }

  limit(value) {
    this.limitValue = value;
    return this;
  }

  async get() {
    return this.snapshot;
  }
}

class FakeCollection extends FakeQuery {
  constructor(name, snapshot) {
    super(snapshot);
    this.name = name;
    this.adds = [];
    this.docs = new Map();
  }

  doc(id) {
    if (!this.docs.has(id)) {
      this.docs.set(id, new FakeDocRef(id));
    }

    return this.docs.get(id);
  }

  async add(data) {
    this.adds.push(data);
    return { id: `${this.name}-doc-1` };
  }
}

class FakeDb {
  constructor(snapshots = {}) {
    this.collections = new Map();
    this.snapshots = snapshots;
  }

  collection(name) {
    if (!this.collections.has(name)) {
      this.collections.set(name, new FakeCollection(name, this.snapshots[name] || { empty: true, docs: [] }));
    }

    return this.collections.get(name);
  }

  async runTransaction(callback) {
    const transaction = {
      get: async (docRef) => docRef.snapshot,
      update: (docRef, data) => docRef.updates.push(data),
    };

    return callback(transaction);
  }
}

describe('firebase collection helpers', () => {
  it('finds an active user by mobile and employee ID', async () => {
    const db = new FakeDb({
      users: {
        empty: false,
        docs: [new FakeDocSnapshot('user-1', { id: 'user-1', name: 'Asha' })],
      },
    });

    const user = await getUserByMobileAndEmpId('9999999999', 'EMP001', db);
    const users = db.collection('users');

    assert.deepEqual(users.filters, [
      { field: 'mobile', operator: '==', value: '9999999999' },
      { field: 'employee_id', operator: '==', value: 'EMP001' },
      { field: 'isActive', operator: '==', value: true },
    ]);
    assert.equal(users.limitValue, 1);
    assert.deepEqual(user, { docId: 'user-1', id: 'user-1', name: 'Asha' });
  });

  it('finds an active user by mobile number', async () => {
    const db = new FakeDb({
      users: {
        empty: false,
        docs: [new FakeDocSnapshot('user-1', { id: 'user-1', name: 'Asha' })],
      },
    });

    const user = await getUserByMobile('9999999999', db);
    const users = db.collection('users');

    assert.deepEqual(users.filters, [
      { field: 'mobile', operator: '==', value: '9999999999' },
      { field: 'isActive', operator: '==', value: true },
    ]);
    assert.equal(users.limitValue, 1);
    assert.deepEqual(user, { docId: 'user-1', id: 'user-1', name: 'Asha' });
  });

  it('upserts Firebase Auth user profiles with safe defaults', async () => {
    const db = new FakeDb();
    const profile = await upsertUserProfile(
      {
        id: 'firebase-user-1',
        name: 'Meera Shah',
        employee_id: 'EMP010',
        mobile: '+919000000010',
      },
      db
    );
    const docRef = db.collection('users').doc('firebase-user-1');

    assert.deepEqual(docRef.sets[0], {
      id: 'firebase-user-1',
      name: 'Meera Shah',
      employee_id: 'EMP010',
      mobile: '+919000000010',
      role: 'employee',
      isActive: true,
    });
    assert.deepEqual(docRef.setOptions, { merge: true });
    assert.deepEqual(profile, {
      docId: 'firebase-user-1',
      id: 'firebase-user-1',
      name: 'Meera Shah',
      employee_id: 'EMP010',
      mobile: '+919000000010',
      role: 'employee',
      isActive: true,
    });
  });

  it('writes attendance records', async () => {
    const db = new FakeDb();

    const attendance = await createAttendanceRecord(
      {
        user_id: 'user-1',
        employee_id: 'EMP001',
      },
      db
    );
    await updateAttendance('attendance-1', { status: 'approved' }, db);

    assert.equal(attendance.docId, 'attendance-doc-1');
    assert.equal(db.collection('attendance').adds[0].status, 'pending');
    assert.equal(db.collection('attendance').adds[0].desk_id, null);
    assert.deepEqual(db.collection('attendance').doc('attendance-1').updates[0], { status: 'approved' });
  });

  it('checks out attendance and releases the desk in one transaction', async () => {
    const db = new FakeDb();

    await checkoutAttendanceAndReleaseDesk(
      {
        docId: 'attendance-1',
        desk_id: 'A1',
      },
      new Date('2026-05-08T18:00:00.000Z'),
      db
    );

    assert.equal(db.collection('desks').doc('A1').updates[0].status, 'free');
    assert.equal(db.collection('desks').doc('A1').updates[0].user_id, null);
    assert.equal(db.collection('desks').doc('A1').updates[0].occupied_since, null);
    assert.equal(db.collection('attendance').doc('attendance-1').updates[0].desk_id, null);
    assert.equal(Boolean(db.collection('attendance').doc('attendance-1').updates[0].check_out), true);
  });

  it('gets user attendance for a date without requiring a composite Firestore index', async () => {
    const db = new FakeDb({
      attendance: {
        empty: false,
        docs: [
          new FakeDocSnapshot('old-attendance', {
            user_id: 'user-1',
            date: new Date('2026-05-07T09:00:00.000Z'),
            status: 'approved',
          }),
          new FakeDocSnapshot('today-attendance', {
            user_id: 'user-1',
            date: new Date('2026-05-08T09:00:00.000Z'),
            status: 'pending',
          }),
        ],
      },
    });

    const attendance = await getAttendanceForUserByDate('user-1', new Date('2026-05-08T10:00:00.000Z'), db);
    const attendanceCollection = db.collection('attendance');

    assert.deepEqual(attendanceCollection.filters, [{ field: 'user_id', operator: '==', value: 'user-1' }]);
    assert.equal(attendance.docId, 'today-attendance');
    assert.equal(attendance.status, 'pending');
  });

  it('gets open user attendance for a date without requiring a composite Firestore index', async () => {
    const db = new FakeDb({
      attendance: {
        empty: false,
        docs: [
          new FakeDocSnapshot('checked-out', {
            user_id: 'user-1',
            date: new Date('2026-05-08T09:00:00.000Z'),
            check_out: new Date('2026-05-08T17:00:00.000Z'),
          }),
          new FakeDocSnapshot('open-attendance', {
            user_id: 'user-1',
            date: new Date('2026-05-08T10:00:00.000Z'),
            check_out: null,
          }),
        ],
      },
    });

    const attendance = await getOpenAttendanceForUserByDate('user-1', new Date('2026-05-08T11:00:00.000Z'), db);
    const attendanceCollection = db.collection('attendance');

    assert.deepEqual(attendanceCollection.filters, [{ field: 'user_id', operator: '==', value: 'user-1' }]);
    assert.equal(attendance.docId, 'open-attendance');
  });

  it('gets free desks ordered by label', async () => {
    const db = new FakeDb({
      desks: {
        empty: false,
        docs: [new FakeDocSnapshot('A1', { id: 'A1', label: 'A1', status: 'free' })],
      },
    });

    const desks = await getFreeDesks(db);
    const desksCollection = db.collection('desks');

    assert.deepEqual(desksCollection.filters, [{ field: 'status', operator: '==', value: 'free' }]);
    assert.deepEqual(desksCollection.orders, [{ field: 'label', direction: 'asc' }]);
    assert.deepEqual(desks, [{ docId: 'A1', id: 'A1', label: 'A1', status: 'free' }]);
  });

  it('gets all desks with occupied user names', async () => {
    const db = new FakeDb({
      desks: {
        empty: false,
        docs: [
          new FakeDocSnapshot('A1', { id: 'A1', label: 'A1', status: 'free', user_id: null }),
          new FakeDocSnapshot('A2', { id: 'A2', label: 'A2', status: 'occupied', user_id: 'user-1' }),
        ],
      },
    });
    db.collection('users').docs.set('user-1', new FakeDocRef('user-1', new FakeDocSnapshot('user-1', { name: 'Asha Mehta' })));

    const desks = await getAllDesksWithOccupants(db);

    assert.deepEqual(db.collection('desks').orders, [{ field: 'label', direction: 'asc' }]);
    assert.deepEqual(desks, [
      { id: 'A1', label: 'A1', status: 'free', occupiedBy: null },
      { id: 'A2', label: 'A2', status: 'occupied', occupiedBy: 'Asha Mehta' },
    ]);
  });

  it('selects a desk by updating desk and attendance in one transaction', async () => {
    const db = new FakeDb({
      attendance: {
        empty: false,
        docs: [
          new FakeDocSnapshot('attendance-1', {
            date: new Date('2026-05-08T09:00:00.000Z'),
            status: 'approved',
            desk_id: null,
          }),
        ],
      },
    });
    db.collection('attendance').docs.set(
      'attendance-1',
      new FakeDocRef(
        'attendance-1',
        new FakeDocSnapshot('attendance-1', {
          date: new Date('2026-05-08T09:00:00.000Z'),
          status: 'approved',
          desk_id: null,
        })
      )
    );
    db.collection('desks').docs.set('A1', new FakeDocRef('A1', new FakeDocSnapshot('A1', { id: 'A1', label: 'A1', status: 'free' })));

    const desk = await selectDeskForUser(
      {
        deskId: 'A1',
        userId: 'user-1',
        date: new Date('2026-05-08T10:00:00.000Z'),
      },
      db
    );

    assert.deepEqual(db.collection('attendance').filters, [{ field: 'user_id', operator: '==', value: 'user-1' }]);
    assert.equal(db.collection('desks').doc('A1').updates[0].status, 'occupied');
    assert.equal(db.collection('desks').doc('A1').updates[0].user_id, 'user-1');
    assert.deepEqual(db.collection('attendance').doc('attendance-1').updates[0], { desk_id: 'A1' });
    assert.equal(desk.id, 'A1');
    assert.equal(desk.label, 'A1');
  });

  it('assigns and releases desks in transactions', async () => {
    const db = new FakeDb();
    db.collection('desks').docs.set('A1', new FakeDocRef('A1', new FakeDocSnapshot('A1', { status: 'free' })));

    await assignDesk('A1', 'user-1', db);
    await releaseDesk('A1', db);

    const updates = db.collection('desks').doc('A1').updates;
    assert.equal(updates[0].status, 'occupied');
    assert.equal(updates[0].user_id, 'user-1');
    assert.equal(updates[1].status, 'free');
    assert.equal(updates[1].user_id, null);
    assert.equal(updates[1].occupied_since, null);
  });

  it('queries attendance using today start and end timestamps', async () => {
    const db = new FakeDb({
      attendance: {
        empty: false,
        docs: [new FakeDocSnapshot('attendance-1', { user_id: 'user-1', status: 'pending' })],
      },
    });

    const attendance = await getTodaysAttendance(db);
    const attendanceCollection = db.collection('attendance');

    assert.equal(attendanceCollection.filters[0].field, 'date');
    assert.equal(attendanceCollection.filters[0].operator, '>=');
    assert.equal(attendanceCollection.filters[1].field, 'date');
    assert.equal(attendanceCollection.filters[1].operator, '<=');
    assert.deepEqual(attendanceCollection.orders, [{ field: 'date', direction: 'asc' }]);
    assert.deepEqual(attendance, [{ docId: 'attendance-1', user_id: 'user-1', status: 'pending' }]);
  });
});
