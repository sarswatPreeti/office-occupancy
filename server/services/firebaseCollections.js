import { FieldValue, Timestamp } from 'firebase-admin/firestore';

export const collectionNames = {
  attendance: 'attendance',
  desks: 'desks',
  users: 'users',
};

let defaultDbPromise;

async function loadDefaultDb() {
  const { db } = await import('./firebase.js');
  return db;
}

async function getDefaultDb() {
  if (!defaultDbPromise) {
    defaultDbPromise = loadDefaultDb();
  }

  return defaultDbPromise;
}

async function resolveDb(firestore) {
  return firestore || getDefaultDb();
}

function mapDoc(doc) {
  return {
    docId: doc.id,
    ...doc.data(),
  };
}

function sanitizeString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function cleanObject(data) {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, sanitizeString(value)])
  );
}

function requireValue(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    throw new Error(`${fieldName} is required`);
  }
}

function toTimestamp(value) {
  if (!value) {
    return value;
  }

  if (value instanceof Date) {
    return Timestamp.fromDate(value);
  }

  return value;
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date = new Date()) {
  const start = startOfDay(date);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999);
}

function toDate(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value.toDate === 'function') {
    return value.toDate();
  }

  const parsedDate = new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function isWithinDay(value, date = new Date()) {
  const normalizedDate = toDate(value);

  if (!normalizedDate) {
    return false;
  }

  return normalizedDate >= startOfDay(date) && normalizedDate <= endOfDay(date);
}

function findRecordForDate(docs, date, predicate = () => true) {
  for (const doc of docs) {
    const record = mapDoc(doc);

    if (isWithinDay(record.date, date) && predicate(record)) {
      return {
        doc,
        record,
      };
    }
  }

  return null;
}

function normalizeAttendanceRecord(data) {
  requireValue(data.user_id, 'user_id');
  requireValue(data.employee_id, 'employee_id');

  return cleanObject({
    user_id: data.user_id,
    employee_id: data.employee_id,
    date: toTimestamp(data.date || startOfToday()),
    check_in: toTimestamp(data.check_in || new Date()),
    check_out: data.check_out ? toTimestamp(data.check_out) : null,
    status: data.status || 'pending',
    desk_id: data.desk_id || null,
  });
}

function normalizeUpdateData(data) {
  const nextData = { ...data };

  if ('date' in nextData) {
    nextData.date = toTimestamp(nextData.date);
  }

  if ('check_in' in nextData) {
    nextData.check_in = toTimestamp(nextData.check_in);
  }

  if ('check_out' in nextData && nextData.check_out) {
    nextData.check_out = toTimestamp(nextData.check_out);
  }

  return cleanObject(nextData);
}

export async function getCollectionRefs(firestore) {
  const database = await resolveDb(firestore);

    return {
      attendance: database.collection(collectionNames.attendance),
      desks: database.collection(collectionNames.desks),
      users: database.collection(collectionNames.users),
    };
  }

export async function getUserByMobileAndEmpId(mobile, employee_id, firestore) {
  try {
    requireValue(mobile, 'mobile');
    requireValue(employee_id, 'employee_id');

    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.users)
      .where('mobile', '==', sanitizeString(mobile))
      .where('employee_id', '==', sanitizeString(employee_id))
      .where('isActive', '==', true)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return null;
    }

    return mapDoc(snapshot.docs[0]);
  } catch (error) {
    throw new Error(`Failed to get user: ${error.message}`);
  }
}

export async function getUserByMobile(mobile, firestore) {
  try {
    requireValue(mobile, 'mobile');

    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.users)
      .where('mobile', '==', sanitizeString(mobile))
      .where('isActive', '==', true)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return null;
    }

    return mapDoc(snapshot.docs[0]);
  } catch (error) {
    throw new Error(`Failed to get user by mobile: ${error.message}`);
  }
}

export async function getUserById(userId, firestore) {
  try {
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const doc = await database.collection(collectionNames.users).doc(sanitizeString(userId)).get();

    if (!doc.exists) {
      return null;
    }

    return mapDoc(doc);
  } catch (error) {
    throw new Error(`Failed to get user by ID: ${error.message}`);
  }
}

export async function upsertUserProfile(data, firestore) {
  try {
    requireValue(data.id, 'id');
    requireValue(data.name, 'name');
    requireValue(data.employee_id, 'employee_id');
    requireValue(data.mobile, 'mobile');

    const database = await resolveDb(firestore);
    const docId = sanitizeString(data.id);
    const payload = cleanObject({
      id: docId,
      name: data.name,
      employee_id: data.employee_id,
      mobile: data.mobile,
      role: data.role || 'employee',
      isActive: data.isActive ?? true,
    });

    await database.collection(collectionNames.users).doc(docId).set(payload, { merge: true });

    return {
      docId,
      ...payload,
    };
  } catch (error) {
    throw new Error(`Failed to upsert user profile: ${error.message}`);
  }
}

export async function createAttendanceRecord(data, firestore) {
  try {
    const database = await resolveDb(firestore);
    const payload = normalizeAttendanceRecord(data);
    const docRef = await database.collection(collectionNames.attendance).add(payload);

    return {
      docId: docRef.id,
      ...payload,
    };
  } catch (error) {
    throw new Error(`Failed to create attendance record: ${error.message}`);
  }
}

export async function updateAttendance(docId, data, firestore) {
  try {
    requireValue(docId, 'docId');

    const database = await resolveDb(firestore);
    const payload = normalizeUpdateData(data);

    await database.collection(collectionNames.attendance).doc(sanitizeString(docId)).update(payload);

    return {
      docId: sanitizeString(docId),
      ...payload,
    };
  } catch (error) {
    throw new Error(`Failed to update attendance: ${error.message}`);
  }
}

export async function checkoutAttendanceAndReleaseDesk(attendance, checkoutTime = new Date(), firestore) {
  try {
    requireValue(attendance?.docId, 'attendance.docId');

    const database = await resolveDb(firestore);
    const attendanceRef = database.collection(collectionNames.attendance).doc(sanitizeString(attendance.docId));
    const attendancePayload = normalizeUpdateData({
      check_out: checkoutTime,
      desk_id: null,
    });

    await database.runTransaction(async (transaction) => {
      if (attendance.desk_id) {
        const deskRef = database.collection(collectionNames.desks).doc(sanitizeString(attendance.desk_id));

        transaction.update(deskRef, {
          status: 'free',
          user_id: null,
          occupied_since: null,
        });
      }

      transaction.update(attendanceRef, attendancePayload);
    });

    return {
      docId: sanitizeString(attendance.docId),
      ...attendancePayload,
    };
  } catch (error) {
    throw new Error(`Failed to check out attendance: ${error.message}`);
  }
}

export async function getOpenAttendanceForUserByDate(userId, date = new Date(), firestore) {
  try {
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.attendance)
      .where('user_id', '==', sanitizeString(userId))
      .get();
    const match = findRecordForDate(
      snapshot.docs,
      date,
      (record) => record.check_out === null || record.check_out === undefined
    );

    return match?.record || null;
  } catch (error) {
    throw new Error(`Failed to get open attendance: ${error.message}`);
  }
}

export async function getAttendanceForUserByDate(userId, date = new Date(), firestore) {
  try {
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.attendance)
      .where('user_id', '==', sanitizeString(userId))
      .get();
    const match = findRecordForDate(snapshot.docs, date);

    return match?.record || null;
  } catch (error) {
    throw new Error(`Failed to get attendance status: ${error.message}`);
  }
}

export async function getAttendanceHistoryForUser(userId, limit = 10, firestore) {
  try {
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.attendance)
      .where('user_id', '==', sanitizeString(userId))
      .get();

    return snapshot.docs
      .map(mapDoc)
      .sort((a, b) => {
        const dateA = toDate(a.date || a.check_in)?.getTime() || 0;
        const dateB = toDate(b.date || b.check_in)?.getTime() || 0;

        return dateB - dateA;
      })
      .slice(0, limit);
  } catch (error) {
    throw new Error(`Failed to get attendance history: ${error.message}`);
  }
}

export async function getAttendanceByDate(date = new Date(), firestore) {
  try {
    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.attendance)
      .where('date', '>=', Timestamp.fromDate(startOfDay(date)))
      .where('date', '<=', Timestamp.fromDate(endOfDay(date)))
      .orderBy('date', 'asc')
      .get();

    return snapshot.docs.map(mapDoc);
  } catch (error) {
    throw new Error(`Failed to get attendance by date: ${error.message}`);
  }
}

export async function getFreeDesks(firestore) {
  try {
    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.desks)
      .where('status', '==', 'free')
      .orderBy('label', 'asc')
      .get();

    return snapshot.docs.map(mapDoc);
  } catch (error) {
    throw new Error(`Failed to get free desks: ${error.message}`);
  }
}

export async function getAllDesksWithOccupants(firestore) {
  try {
    const database = await resolveDb(firestore);
    const snapshot = await database.collection(collectionNames.desks).orderBy('label', 'asc').get();
    const desks = [];

    for (const doc of snapshot.docs) {
      const desk = mapDoc(doc);
      let occupiedBy = null;

      if (desk.status === 'occupied' && desk.user_id) {
        const user = await getUserById(desk.user_id, database);
        occupiedBy = user?.name || null;
      }

      desks.push({
        id: desk.id || desk.docId,
        label: desk.label,
        status: desk.status,
        occupiedBy,
      });
    }

    return desks;
  } catch (error) {
    throw new Error(`Failed to get desks: ${error.message}`);
  }
}

export async function getDeskById(deskId, firestore) {
  try {
    requireValue(deskId, 'deskId');

    const database = await resolveDb(firestore);
    const doc = await database.collection(collectionNames.desks).doc(sanitizeString(deskId)).get();

    if (!doc.exists) {
      return null;
    }

    return mapDoc(doc);
  } catch (error) {
    throw new Error(`Failed to get desk by ID: ${error.message}`);
  }
}

export async function selectDeskForUser({ deskId, userId, date = new Date() }, firestore) {
  try {
    requireValue(deskId, 'deskId');
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const attendanceSnapshot = await database
      .collection(collectionNames.attendance)
      .where('user_id', '==', sanitizeString(userId))
      .get();
    const attendanceMatch = findRecordForDate(
      attendanceSnapshot.docs,
      date,
      (record) => record.status === 'approved'
    );

    if (!attendanceMatch) {
      throw new Error('User must have an approved attendance record before selecting a desk');
    }

    const attendanceDoc = attendanceMatch.doc;
    const attendance = attendanceMatch.record;

    if (attendance.desk_id) {
      throw new Error('User already has a desk assigned today');
    }

    const deskRef = database.collection(collectionNames.desks).doc(sanitizeString(deskId));
    const attendanceRef = database.collection(collectionNames.attendance).doc(attendance.docId);

    return database.runTransaction(async (transaction) => {
      const attendanceTransactionDoc = await transaction.get(attendanceRef);
      const deskDoc = await transaction.get(deskRef);

      if (!attendanceTransactionDoc.exists) {
        throw new Error('User must have an approved attendance record before selecting a desk');
      }

      const latestAttendance = attendanceTransactionDoc.data();

      if (!isWithinDay(latestAttendance.date, date) || latestAttendance.status !== 'approved') {
        throw new Error('User must have an approved attendance record before selecting a desk');
      }

      if (latestAttendance.desk_id) {
        throw new Error('User already has a desk assigned today');
      }

      if (!deskDoc.exists) {
        throw new Error('Desk not found');
      }

      const desk = deskDoc.data();

      if (desk.status !== 'free') {
        throw new Error('Desk is not free');
      }

      const deskPayload = {
        status: 'occupied',
        user_id: sanitizeString(userId),
        occupied_since: FieldValue.serverTimestamp(),
      };

      transaction.update(deskRef, deskPayload);
      transaction.update(attendanceRef, {
        desk_id: sanitizeString(deskId),
      });

      return {
        id: desk.id || sanitizeString(deskId),
        label: desk.label,
        ...deskPayload,
      };
    });
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function assignDesk(deskId, userId, firestore) {
  try {
    requireValue(deskId, 'deskId');
    requireValue(userId, 'userId');

    const database = await resolveDb(firestore);
    const desks = database.collection(collectionNames.desks);
    const activeDeskSnapshot = await desks
      .where('user_id', '==', sanitizeString(userId))
      .where('status', '==', 'occupied')
      .limit(1)
      .get();

    if (!activeDeskSnapshot.empty) {
      throw new Error('User already has an active desk');
    }

    return database.runTransaction(async (transaction) => {
      const deskRef = desks.doc(sanitizeString(deskId));
      const deskDoc = await transaction.get(deskRef);

      if (!deskDoc.exists) {
        throw new Error('Desk not found');
      }

      const desk = deskDoc.data();

      if (desk.status !== 'free') {
        throw new Error('Desk is not free');
      }

      const payload = {
        status: 'occupied',
        user_id: sanitizeString(userId),
        occupied_since: FieldValue.serverTimestamp(),
      };

      transaction.update(deskRef, payload);

      return {
        docId: sanitizeString(deskId),
        ...desk,
        ...payload,
      };
    });
  } catch (error) {
    throw new Error(`Failed to assign desk: ${error.message}`);
  }
}

export async function releaseDesk(deskId, firestore) {
  try {
    requireValue(deskId, 'deskId');

    const database = await resolveDb(firestore);
    const desks = database.collection(collectionNames.desks);

    return database.runTransaction(async (transaction) => {
      const deskRef = desks.doc(sanitizeString(deskId));
      const deskDoc = await transaction.get(deskRef);

      if (!deskDoc.exists) {
        throw new Error('Desk not found');
      }

      const desk = deskDoc.data();
      const payload = {
        status: 'free',
        user_id: null,
        occupied_since: null,
      };

      transaction.update(deskRef, payload);

      return {
        docId: sanitizeString(deskId),
        ...desk,
        ...payload,
      };
    });
  } catch (error) {
    throw new Error(`Failed to release desk: ${error.message}`);
  }
}

export async function getTodaysAttendance(firestore) {
  try {
    const database = await resolveDb(firestore);
    const snapshot = await database
      .collection(collectionNames.attendance)
      .where('date', '>=', Timestamp.fromDate(startOfToday()))
      .where('date', '<=', Timestamp.fromDate(endOfDay(startOfToday())))
      .orderBy('date', 'asc')
      .get();

    return snapshot.docs.map(mapDoc);
  } catch (error) {
    throw new Error(`Failed to get today's attendance: ${error.message}`);
  }
}
