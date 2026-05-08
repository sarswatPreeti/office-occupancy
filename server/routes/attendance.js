import { Router } from 'express';
import {
  approveAttendance,
  checkIn,
  checkOut,
  getAdminAttendance,
  getMyHistory,
  getMyStatus,
  rejectAttendance,
} from '../controllers/attendanceController.js';
import { requireAdmin, verifyToken } from '../middleware/auth.js';

const router = Router();

router.use(verifyToken);
router.post('/checkin', checkIn);
router.post('/checkout', checkOut);
router.get('/my-history', getMyHistory);
router.get('/my-status', getMyStatus);
router.get('/today', requireAdmin, getAdminAttendance);
router.get('/admin/all', requireAdmin, getAdminAttendance);
router.post('/admin/approve/:attendanceId', requireAdmin, approveAttendance);
router.post('/admin/reject/:attendanceId', requireAdmin, rejectAttendance);

export default router;
