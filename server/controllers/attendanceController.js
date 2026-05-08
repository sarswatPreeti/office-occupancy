import {
  checkoutAttendanceAndReleaseDesk,
  createAttendanceRecord,
  getAttendanceByDate,
  getAttendanceForUserByDate,
  getAttendanceHistoryForUser,
  getDeskById,
  getOpenAttendanceForUserByDate,
  getUserById,
  updateAttendance,
} from '../services/firebaseCollections.js';

function parseDate(value, fallbackDate = new Date()) {
  if (!value) {
    return fallbackDate;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date. Use YYYY-MM-DD.');
  }

  return parsed;
}

function toIso(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }

  return value;
}

function buildStatusPayload(attendance) {
  if (!attendance) {
    return {
      attendanceId: null,
      status: 'not_checked_in',
      check_in: null,
      check_out: null,
      desk_id: null,
      allowDeskSelection: false,
      canCheckIn: true,
      canCheckOut: false,
    };
  }

  const hasCheckedOut = Boolean(attendance.check_out);

  return {
    attendanceId: attendance.docId,
    status: attendance.status,
    check_in: toIso(attendance.check_in),
    check_out: toIso(attendance.check_out),
    desk_id: attendance.desk_id || null,
    allowDeskSelection: Boolean(attendance.allowDeskSelection),
    canCheckIn: hasCheckedOut,
    canCheckOut: !hasCheckedOut,
  };
}

function requireAttendanceId(req, res) {
  const attendanceId = req.params?.attendanceId?.trim();

  if (!attendanceId) {
    res.status(400).json({ error: 'Attendance ID is required' });
    return null;
  }

  return attendanceId;
}

export function createAttendanceControllers(dependencies = {}) {
  const {
    createAttendanceRecord: addAttendance = createAttendanceRecord,
    getAttendanceByDate: findAttendanceByDate = getAttendanceByDate,
    getAttendanceForUserByDate: findAttendanceForUserByDate = getAttendanceForUserByDate,
    getAttendanceHistoryForUser: findAttendanceHistoryForUser = getAttendanceHistoryForUser,
    getDeskById: findDeskById = getDeskById,
    getOpenAttendanceForUserByDate: findOpenAttendanceForUserByDate = getOpenAttendanceForUserByDate,
    getUserById: findUserById = getUserById,
    checkoutAttendanceAndReleaseDesk: checkoutAndReleaseDesk = checkoutAttendanceAndReleaseDesk,
    updateAttendance: patchAttendance = updateAttendance,
    now = () => new Date(),
  } = dependencies;

  async function checkIn(req, res, next) {
    try {
      const currentDate = now();
      const existingOpenAttendance = await findOpenAttendanceForUserByDate(req.user.userId, currentDate);

      if (existingOpenAttendance) {
        return res.status(409).json({
          error: 'You are already checked in today',
        });
      }

      const attendance = await addAttendance({
        user_id: req.user.userId,
        employee_id: req.user.employeeId,
        date: currentDate,
        check_in: currentDate,
        check_out: null,
        status: 'pending',
        desk_id: null,
        allowDeskSelection: false,
      });

      return res.json({
        attendanceId: attendance.docId,
        message: 'Check-in submitted, awaiting admin approval',
      });
    } catch (error) {
      return next(error);
    }
  }

  async function checkOut(req, res, next) {
    try {
      const currentDate = now();
      const attendance = await findOpenAttendanceForUserByDate(req.user.userId, currentDate);

      if (!attendance) {
        return res.status(404).json({
          error: 'No open attendance record found for today',
        });
      }

      await checkoutAndReleaseDesk(attendance, currentDate);

      return res.json({
        message: 'Checked out successfully',
      });
    } catch (error) {
      return next(error);
    }
  }

  async function getMyStatus(req, res, next) {
    try {
      const attendance = await findAttendanceForUserByDate(req.user.userId, now());

      return res.json({
        success: true,
        data: buildStatusPayload(attendance),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function getAdminAttendance(req, res, next) {
    try {
      const date = parseDate(req.query?.date, now());
      const attendance = await findAttendanceByDate(date);
      const rows = [];

      for (const record of attendance) {
        const [user, desk] = await Promise.all([
          findUserById(record.user_id),
          record.desk_id ? findDeskById(record.desk_id) : null,
        ]);

        rows.push({
          attendanceId: record.docId,
          user_id: record.user_id,
          name: user?.name || 'Unknown',
          employee_id: user?.employee_id || record.employee_id,
          status: record.status,
          desk: desk?.label || record.desk_id || null,
          desk_id: record.desk_id || null,
          check_in: toIso(record.check_in),
          check_out: toIso(record.check_out),
        });
      }

      return res.json({
        success: true,
        data: {
          attendance: rows,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async function getMyHistory(req, res, next) {
    try {
      const requestedLimit = Number.parseInt(req.query?.limit, 10);
      const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 30) : 10;
      const attendance = await findAttendanceHistoryForUser(req.user.userId, limit);
      const rows = [];

      for (const record of attendance) {
        const desk = record.desk_id ? await findDeskById(record.desk_id) : null;

        rows.push({
          attendanceId: record.docId,
          date: toIso(record.date),
          status: record.status,
          desk: desk?.label || record.desk_id || null,
          desk_id: record.desk_id || null,
          check_in: toIso(record.check_in),
          check_out: toIso(record.check_out),
        });
      }

      return res.json({
        success: true,
        data: {
          attendance: rows,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async function approveAttendance(req, res, next) {
    try {
      const attendanceId = requireAttendanceId(req, res);

      if (!attendanceId) {
        return undefined;
      }

      await patchAttendance(attendanceId, {
        status: 'approved',
        allowDeskSelection: true,
      });

      return res.json({
        message: 'Attendance approved',
      });
    } catch (error) {
      return next(error);
    }
  }

  async function rejectAttendance(req, res, next) {
    try {
      const attendanceId = requireAttendanceId(req, res);

      if (!attendanceId) {
        return undefined;
      }

      await patchAttendance(attendanceId, {
        status: 'rejected',
        allowDeskSelection: false,
      });

      return res.json({
        message: 'Attendance rejected',
      });
    } catch (error) {
      return next(error);
    }
  }

  return {
    approveAttendance,
    checkIn,
    checkOut,
    getAdminAttendance,
    getMyHistory,
    getMyStatus,
    rejectAttendance,
  };
}

export const {
  approveAttendance,
  checkIn,
  checkOut,
  getAdminAttendance,
  getMyHistory,
  getMyStatus,
  rejectAttendance,
} = createAttendanceControllers();
