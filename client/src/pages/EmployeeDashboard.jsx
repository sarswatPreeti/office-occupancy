import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { DashboardCard, LineChart, MetricTile, StatusBars, StatusPill } from '../components/DashboardWidgets.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../utils/api.js';
import { buildAttendanceTrend, buildEmployeeDashboardMetrics, buildStatusBreakdown } from '../utils/dashboardMetrics.js';
import { getDashboardThemeClasses } from '../utils/themeClasses.js';

function formatDateTime(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function formatDate(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function formatTime(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function getStatusLabel(status) {
  const labels = {
    approved: 'Approved',
    not_checked_in: 'Not checked in',
    pending: 'Pending',
    rejected: 'Rejected',
  };

  return labels[status] || 'Pending';
}

function LoadingSpinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />;
}

function readHistoryResponse(response) {
  return response.data?.data?.attendance || [];
}

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [attendanceStatus, setAttendanceStatus] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [action, setAction] = useState(null);

  const loadStatus = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }

    try {
      const response = await api.get('/attendance/my-status');
      setAttendanceStatus(response.data.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to load attendance status');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  const loadHistory = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoadingHistory(true);
    }

    try {
      const response = await api.get('/attendance/my-history?limit=10');
      setHistoryRows(readHistoryResponse(response));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to load attendance history');
    } finally {
      if (!silent) {
        setLoadingHistory(false);
      }
    }
  }, []);

  useEffect(() => {
    loadStatus();
    loadHistory();

    const intervalId = window.setInterval(() => {
      loadStatus({ silent: true });
      loadHistory({ silent: true });
    }, 30 * 1000);

    return () => window.clearInterval(intervalId);
  }, [loadHistory, loadStatus]);

  const handleCheckIn = async () => {
    setAction('checkin');

    try {
      const response = await api.post('/attendance/checkin');
      toast.success(response.data.message || 'Check-in submitted');
      await loadStatus({ silent: true });
      await loadHistory({ silent: true });
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to check in');
    } finally {
      setAction(null);
    }
  };

  const handleCheckOut = async () => {
    setAction('checkout');

    try {
      const response = await api.post('/attendance/checkout');
      toast.success(response.data.message || 'Checked out successfully');
      await loadStatus({ silent: true });
      await loadHistory({ silent: true });
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to check out');
    } finally {
      setAction(null);
    }
  };

  const status = attendanceStatus?.status || 'not_checked_in';
  const isApproved = status === 'approved';
  const hasDesk = Boolean(attendanceStatus?.desk_id);
  const canCheckIn = Boolean(attendanceStatus?.canCheckIn);
  const canCheckOut = Boolean(attendanceStatus?.canCheckOut);
  const welcomeName = user?.name?.split(' ')[0] || 'Employee';
  const metrics = useMemo(() => buildEmployeeDashboardMetrics(historyRows), [historyRows]);
  const statusBreakdown = useMemo(() => buildStatusBreakdown(historyRows), [historyRows]);
  const trend = useMemo(() => buildAttendanceTrend(historyRows), [historyRows]);
  const themeClasses = getDashboardThemeClasses();

  return (
    <div className="w-full space-y-7">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-300">Employee Workspace</p>
          <h1 className="mt-3 text-3xl font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100 sm:text-4xl">
            Welcome, {welcomeName}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Your check-in status, desk usage, and recent attendance history.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canCheckIn ? (
            <button
              type="button"
              onClick={handleCheckIn}
              disabled={action === 'checkin'}
              className="flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold uppercase tracking-wide text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-cyan-300/50"
            >
              {action === 'checkin' ? <LoadingSpinner /> : null}
              {action === 'checkin' ? 'Submitting' : 'Check In'}
            </button>
          ) : null}
          {isApproved && !hasDesk ? (
            <Link
              to="/desks"
              className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-5 py-3 text-sm font-bold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-300/30 dark:bg-emerald-300/10 dark:text-emerald-100 dark:hover:bg-emerald-300/20"
            >
              Select Desk
            </Link>
          ) : null}
          {isApproved && hasDesk && canCheckOut ? (
            <button
              type="button"
              onClick={handleCheckOut}
              disabled={action === 'checkout'}
              className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-50 px-5 py-3 text-sm font-bold uppercase tracking-wide text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-rose-300/30 dark:bg-rose-300/10 dark:text-rose-100 dark:hover:bg-rose-300/20"
            >
              {action === 'checkout' ? <LoadingSpinner /> : null}
              {action === 'checkout' ? 'Checking out' : 'Check Out'}
            </button>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Total Check-ins" value={loadingHistory ? '...' : metrics.totalCheckIns} helper="Recent records" tone="cyan" />
        <MetricTile label="Approved Days" value={loadingHistory ? '...' : metrics.approvedDays} helper="Cleared by admin" tone="emerald" />
        <MetricTile label="Desks Used" value={loadingHistory ? '...' : metrics.desksUsed} helper={hasDesk ? `Today: ${attendanceStatus.desk_id}` : 'No active desk'} tone="amber" />
        <MetricTile label="Average Hours" value={loadingHistory ? '...' : metrics.averageHours} helper="Completed days" tone="rose" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <DashboardCard>
          <div className="flex items-start justify-between gap-3">
          <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Today</p>
              <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-slate-100">{loading ? 'Loading' : getStatusLabel(status)}</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-500">Current attendance flow and desk assignment.</p>
            </div>
            <StatusPill status={status} />
          </div>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className={themeClasses.cardSoft}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Check In</dt>
              <dd className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-100">{formatDateTime(attendanceStatus?.check_in)}</dd>
            </div>
            <div className={themeClasses.cardSoft}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Check Out</dt>
              <dd className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-100">{formatDateTime(attendanceStatus?.check_out)}</dd>
            </div>
            <div className={themeClasses.cardSoft}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Desk</dt>
              <dd className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-100">{attendanceStatus?.desk_id || '-'}</dd>
            </div>
            <div className={themeClasses.cardSoft}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last Check-out</dt>
              <dd className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-100">{formatDateTime(attendanceStatus?.check_out)}</dd>
            </div>
          </dl>
        </DashboardCard>

        <LineChart points={trend} title="Attendance Trend" subtitle="Recent check-in activity" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.7fr_1.3fr]">
        <StatusBars breakdown={statusBreakdown} />

        <DashboardCard>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">Employee History</p>
              <h2 className="mt-2 text-xl font-semibold text-slate-950 dark:text-slate-100">Check-in and Desk Records</h2>
            </div>
            <span className="text-sm text-slate-500">Last {historyRows.length} records</span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.16em] text-slate-500 dark:border-emerald-300/10">
                <tr>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Check In</th>
                  <th className="px-3 py-3 font-semibold">Check Out</th>
                  <th className="px-3 py-3 font-semibold">Desk Used</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-emerald-300/10">
                {loadingHistory ? (
                  <tr>
                    <td className="px-3 py-6 text-center text-slate-500" colSpan="5">
                      Loading attendance history...
                    </td>
                  </tr>
                ) : historyRows.length === 0 ? (
                  <tr>
                    <td className="px-3 py-6 text-center text-slate-500" colSpan="5">
                      No attendance history yet.
                    </td>
                  </tr>
                ) : (
                  historyRows.map((row) => (
                    <tr key={row.attendanceId} className="text-slate-700 dark:text-slate-300">
                      <td className="px-3 py-4 font-medium text-slate-950 dark:text-slate-100">{formatDate(row.date || row.check_in)}</td>
                      <td className="px-3 py-4">{formatTime(row.check_in)}</td>
                      <td className="px-3 py-4">{formatTime(row.check_out)}</td>
                      <td className="px-3 py-4">{row.desk || row.desk_id || '-'}</td>
                      <td className="px-3 py-4">
                        <StatusPill status={row.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      </div>
    </div>
  );
}
