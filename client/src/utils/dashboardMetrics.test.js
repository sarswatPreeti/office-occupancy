import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAttendanceTrend, buildEmployeeDashboardMetrics, buildStatusBreakdown } from './dashboardMetrics.js';

const attendanceRows = [
  {
    status: 'approved',
    desk: 'A1',
    desk_id: 'A1',
    check_in: '2026-05-08T09:00:00.000Z',
    check_out: '2026-05-08T17:30:00.000Z',
  },
  {
    status: 'pending',
    desk: null,
    check_in: '2026-05-07T09:20:00.000Z',
    check_out: null,
  },
  {
    status: 'rejected',
    desk: null,
    check_in: '2026-05-06T10:00:00.000Z',
    check_out: null,
  },
];

test('buildEmployeeDashboardMetrics summarizes employee history', () => {
  assert.deepEqual(buildEmployeeDashboardMetrics(attendanceRows), {
    approvedDays: 1,
    totalCheckIns: 3,
    desksUsed: 1,
    averageHours: '8.5h',
  });
});

test('buildStatusBreakdown counts attendance statuses', () => {
  assert.deepEqual(buildStatusBreakdown(attendanceRows), [
    { label: 'Approved', count: 1, status: 'approved' },
    { label: 'Pending', count: 1, status: 'pending' },
    { label: 'Rejected', count: 1, status: 'rejected' },
  ]);
});

test('buildAttendanceTrend creates recent trend points', () => {
  assert.deepEqual(buildAttendanceTrend(attendanceRows), [
    { label: 'May 06', value: 1 },
    { label: 'May 07', value: 1 },
    { label: 'May 08', value: 1 },
  ]);
});
