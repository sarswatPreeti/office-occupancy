function getRowDate(row) {
  const value = row.date || row.check_in;
  const date = value ? new Date(value) : null;

  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function getHours(row) {
  if (!row.check_in || !row.check_out) {
    return 0;
  }

  const checkIn = new Date(row.check_in);
  const checkOut = new Date(row.check_out);

  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) {
    return 0;
  }

  return Math.max((checkOut.getTime() - checkIn.getTime()) / 36e5, 0);
}

export function buildEmployeeDashboardMetrics(rows = []) {
  const completedRows = rows.filter((row) => row.check_in && row.check_out);
  const totalHours = completedRows.reduce((sum, row) => sum + getHours(row), 0);
  const averageHours = completedRows.length > 0 ? `${(totalHours / completedRows.length).toFixed(1)}h` : '0h';

  return {
    approvedDays: rows.filter((row) => row.status === 'approved').length,
    totalCheckIns: rows.length,
    desksUsed: new Set(rows.map((row) => row.desk || row.desk_id).filter(Boolean)).size,
    averageHours,
  };
}

export function buildStatusBreakdown(rows = []) {
  const counts = rows.reduce(
    (summary, row) => ({
      ...summary,
      [row.status]: (summary[row.status] || 0) + 1,
    }),
    {}
  );

  return [
    { label: 'Approved', count: counts.approved || 0, status: 'approved' },
    { label: 'Pending', count: counts.pending || 0, status: 'pending' },
    { label: 'Rejected', count: counts.rejected || 0, status: 'rejected' },
  ];
}

export function buildAttendanceTrend(rows = [], maxPoints = 7) {
  const countByDay = rows.reduce((summary, row) => {
    const date = getRowDate(row);

    if (!date) {
      return summary;
    }

    const key = date.toISOString().slice(0, 10);

    return {
      ...summary,
      [key]: (summary[key] || 0) + 1,
    };
  }, {});

  return Object.entries(countByDay)
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .slice(-maxPoints)
    .map(([date, value]) => ({
      label: new Intl.DateTimeFormat('en-US', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
      }).format(new Date(`${date}T00:00:00.000Z`)),
      value,
    }));
}
