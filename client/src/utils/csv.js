const ATTENDANCE_HEADERS = ['Employee Name', 'Employee ID', 'Status', 'Desk', 'Check In', 'Check Out'];

function escapeCsvValue(value) {
  const normalizedValue = value ?? '';
  const text = String(normalizedValue);

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildAttendanceCsv(rows = []) {
  const lines = [
    ATTENDANCE_HEADERS.join(','),
    ...rows.map((row) =>
      [
        row.name,
        row.employee_id,
        row.status,
        row.desk || row.desk_id,
        row.check_in,
        row.check_out,
      ]
        .map(escapeCsvValue)
        .join(',')
    ),
  ];

  return lines.join('\n');
}
