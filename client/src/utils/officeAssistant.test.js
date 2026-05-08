import assert from 'node:assert/strict';
import test from 'node:test';
import { answerOfficeQuestion, getAssistantSuggestions } from './officeAssistant.js';

const desks = [
  { id: 'A1', label: 'A1', status: 'occupied', occupiedBy: 'Asha Mehta' },
  { id: 'A2', label: 'A2', status: 'free', occupiedBy: null },
  { id: 'B1', label: 'B1', status: 'occupied', occupiedBy: 'Ravi Kumar' },
];

const adminAttendance = [
  { attendanceId: '1', name: 'Asha Mehta', status: 'approved', desk: 'A1', check_in: '2026-05-08T04:00:00.000Z' },
  { attendanceId: '2', name: 'Ravi Kumar', status: 'pending', desk: null, check_in: '2026-05-08T04:15:00.000Z' },
  { attendanceId: '3', name: 'Mina Das', status: 'rejected', desk: null, check_in: '2026-05-08T04:30:00.000Z' },
];

test('answers occupied desk questions from current desk data', () => {
  const answer = answerOfficeQuestion('how many seats are occupied?', {
    desks,
    role: 'admin',
  });

  assert.match(answer, /2 of 3 desks are occupied/);
  assert.match(answer, /A1, B1/);
});

test('answers admin present employee questions from attendance data', () => {
  const answer = answerOfficeQuestion('how many employees are present today?', {
    adminAttendance,
    role: 'admin',
  });

  assert.match(answer, /2 employees are present today/);
  assert.match(answer, /1 pending approval/);
});

test('answers employee attendance history questions from personal history', () => {
  const answer = answerOfficeQuestion('how many days did I attend?', {
    myHistory: [
      { status: 'approved', desk: 'A1' },
      { status: 'pending', desk: null },
      { status: 'rejected', desk: null },
    ],
    role: 'employee',
  });

  assert.match(answer, /2 attended days/);
  assert.match(answer, /1 approved/);
});

test('returns role-specific suggestions', () => {
  assert.ok(getAssistantSuggestions('admin').includes('How many employees are present?'));
  assert.ok(getAssistantSuggestions('employee').includes('How many days did I attend?'));
});
