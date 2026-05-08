import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAttendanceCsv } from './csv.js';

test('buildAttendanceCsv exports attendance rows with escaped values', () => {
  const csv = buildAttendanceCsv([
    {
      name: 'Jane, Admin',
      employee_id: 'EMP-001',
      status: 'approved',
      desk: 'A1',
      check_in: '2026-05-08T03:30:00.000Z',
      check_out: null,
    },
  ]);

  assert.equal(
    csv,
    [
      'Employee Name,Employee ID,Status,Desk,Check In,Check Out',
      '"Jane, Admin",EMP-001,approved,A1,2026-05-08T03:30:00.000Z,',
    ].join('\n')
  );
});
