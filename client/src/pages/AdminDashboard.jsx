import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { DashboardCard, LineChart, MetricTile, StatusBars, StatusPill } from '../components/DashboardWidgets.jsx';
import DeskGrid from '../components/DeskGrid.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../utils/api.js';
import { buildAttendanceCsv } from '../utils/csv.js';
import { buildStatusBreakdown } from '../utils/dashboardMetrics.js';
import { getFirebaseDb } from '../utils/firebase.js';

const tabs = [
  { id: 'requests', label: 'Attendance Requests' },
  { id: 'desks', label: 'Live Desk Map' },
  { id: 'summary', label: 'Summary' },
];

function formatDateTime(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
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

function normalizeDesk(docId, data) {
  return {
    id: data.id || docId,
    label: data.label || data.id || docId,
    status: data.status || 'free',
    user_id: data.user_id || null,
    occupiedBy: data.occupiedBy || null,
  };
}

function sortDesks(desks) {
  return [...desks].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

function readAttendanceResponse(response) {
  return response.data?.data?.attendance || response.data?.attendance || [];
}

function readDesksResponse(response) {
  return Array.isArray(response.data) ? response.data : response.data?.data?.desks || [];
}

function TabButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 px-3 py-3 text-sm font-semibold transition ${
        active
          ? 'border-blue-600 text-blue-700 dark:border-cyan-300 dark:text-cyan-100'
          : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('requests');
  const [attendance, setAttendance] = useState([]);
  const [desks, setDesks] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [loadingDesks, setLoadingDesks] = useState(true);
  const [actionId, setActionId] = useState(null);

  const loadAttendance = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoadingAttendance(true);
    }

    try {
      const response = await api.get('/attendance/admin/all');
      setAttendance(readAttendanceResponse(response));
    } catch (error) {
      if (!silent) {
        toast.error(error.response?.data?.error || 'Unable to load attendance requests');
        setAttendance([]);
      }
    } finally {
      if (!silent) {
        setLoadingAttendance(false);
      }
    }
  }, []);

  const loadDesks = useCallback(async () => {
    setLoadingDesks(true);

    try {
      const response = await api.get('/desks');
      setDesks(sortDesks(readDesksResponse(response)));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to load desks');
      setDesks([]);
    } finally {
      setLoadingDesks(false);
    }
  }, []);

  useEffect(() => {
    loadAttendance();

    const intervalId = window.setInterval(() => {
      loadAttendance({ silent: true });
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [loadAttendance]);

  useEffect(() => {
    loadDesks();
  }, [loadDesks]);

  useEffect(() => {
    let unsubscribe = () => {};

    try {
      const db = getFirebaseDb();
      const desksQuery = query(collection(db, 'desks'), orderBy('label', 'asc'));

      unsubscribe = onSnapshot(
        desksQuery,
        (snapshot) => {
          setDesks((currentDesks) => {
            const knownOccupiedNames = currentDesks.reduce((names, desk) => {
              if (desk.occupiedBy) {
                names[desk.id] = desk.occupiedBy;
              }

              return names;
            }, {});

            const nextDesks = snapshot.docs.map((doc) => {
              const desk = normalizeDesk(doc.id, doc.data());

              return {
                ...desk,
                occupiedBy: knownOccupiedNames[desk.id] || null,
              };
            });

            return sortDesks(nextDesks);
          });
          setLoadingDesks(false);
        },
        () => {
          toast.error('Unable to listen for live desk updates');
          setLoadingDesks(false);
        }
      );
    } catch (error) {
      toast.error(error.message || 'Unable to initialize live desk updates');
      setLoadingDesks(false);
    }

    return () => unsubscribe();
  }, []);

  const summary = useMemo(() => {
    const totalEmployees = new Set(attendance.map((row) => row.employee_id).filter(Boolean)).size;
    const presentToday = attendance.filter((row) => row.status !== 'rejected').length;
    const pendingApprovals = attendance.filter((row) => row.status === 'pending').length;
    const desksUsed = desks.filter((desk) => desk.status === 'occupied').length;

    return {
      desksUsed,
      pendingApprovals,
      presentToday,
      totalEmployees,
    };
  }, [attendance, desks]);

  const presentEmployees = useMemo(
    () => attendance.filter((row) => row.status !== 'rejected'),
    [attendance]
  );

  const occupiedDeskCount = desks.filter((desk) => desk.status === 'occupied').length;
  const adminName = user?.name || 'Admin';
  const welcomeName = adminName.split(' ')[0] || 'Admin';
  const statusBreakdown = useMemo(() => buildStatusBreakdown(attendance), [attendance]);
  const checkInTrend = useMemo(() => {
    const sortedRows = [...attendance]
      .filter((row) => row.check_in)
      .sort((a, b) => new Date(a.check_in).getTime() - new Date(b.check_in).getTime());

    return sortedRows.map((row, index) => ({
      label: formatTime(row.check_in),
      value: index + 1,
    }));
  }, [attendance]);

  const handleDecision = async (row, nextStatus) => {
    setActionId(`${nextStatus}-${row.attendanceId}`);

    try {
      const endpoint =
        nextStatus === 'approved'
          ? `/attendance/admin/approve/${row.attendanceId}`
          : `/attendance/admin/reject/${row.attendanceId}`;

      await api.post(endpoint);

      setAttendance((currentRows) =>
        currentRows.map((currentRow) =>
          currentRow.attendanceId === row.attendanceId ? { ...currentRow, status: nextStatus } : currentRow
        )
      );
      toast.success(nextStatus === 'approved' ? 'Attendance approved' : 'Attendance rejected');
    } catch (error) {
      toast.error(error.response?.data?.error || `Unable to mark attendance as ${nextStatus}`);
    } finally {
      setActionId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(attendance);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'todays-attendance.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full space-y-7">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-300">Admin Control Room</p>
          <h1 className="mt-3 text-3xl font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100 sm:text-4xl">
            Welcome, {welcomeName}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Approve attendance, monitor occupancy, and export today&apos;s records.</p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold uppercase tracking-wide text-slate-950 transition hover:bg-cyan-200"
        >
          Export CSV
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Total Employees" value={summary.totalEmployees} helper="Today with records" tone="cyan" />
        <MetricTile label="Present Today" value={summary.presentToday} helper="Not rejected" tone="emerald" />
        <MetricTile label="Pending Approvals" value={summary.pendingApprovals} helper="Needs action" tone="amber" />
        <MetricTile label="Desks Used" value={summary.desksUsed} helper={`${desks.length} total desks`} tone="rose" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <LineChart points={checkInTrend} title="Check-in Flow" subtitle="Cumulative arrivals today" />
        <StatusBars breakdown={statusBreakdown} />
      </div>

      <nav
        className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 shadow-sm dark:border-emerald-300/10 dark:bg-slate-900/80"
        aria-label="Admin dashboard tabs"
      >
        {tabs.map((tab) => (
          <TabButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </TabButton>
        ))}
      </nav>

      {activeTab === 'requests' ? (
        <DashboardCard>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Employees Attendance</h2>
            <span className="text-sm text-slate-500">Refreshes every 30 seconds</span>
          </div>

          {loadingAttendance ? (
            <p className="text-sm text-slate-500">Loading attendance requests...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.16em] text-slate-500 dark:border-emerald-300/10">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Employee Name</th>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Check-in Time</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-emerald-300/10">
                  {attendance.length === 0 ? (
                    <tr>
                      <td className="px-4 py-6 text-center text-slate-500" colSpan="5">
                        No attendance requests for today.
                      </td>
                    </tr>
                  ) : (
                    attendance.map((row) => (
                      <tr key={row.attendanceId}>
                        <td className="px-4 py-4 font-medium text-slate-950 dark:text-slate-100">{row.name}</td>
                        <td className="px-4 py-4 text-slate-700 dark:text-slate-300">{row.employee_id}</td>
                        <td className="px-4 py-4 text-slate-700 dark:text-slate-300">{formatDateTime(row.check_in)}</td>
                        <td className="px-4 py-3">
                          <StatusPill status={row.status} />
                        </td>
                        <td className="px-4 py-3">
                          {row.status === 'pending' ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleDecision(row, 'approved')}
                                disabled={Boolean(actionId)}
                                className="rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-green-300"
                              >
                                {actionId === `approved-${row.attendanceId}` ? 'Approving' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDecision(row, 'rejected')}
                                disabled={Boolean(actionId)}
                                className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300"
                              >
                                {actionId === `rejected-${row.attendanceId}` ? 'Rejecting' : 'Reject'}
                              </button>
                            </div>
                          ) : (
                            <StatusPill status={row.status} />
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>
      ) : null}

      {activeTab === 'desks' ? (
        <DashboardCard>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Live Desk Map</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {occupiedDeskCount} / {desks.length} desks occupied
              </span>
              <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <span className="h-3 w-3 rounded-sm border border-green-500 bg-white" />
                Free
              </span>
              <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <span className="h-3 w-3 rounded-sm bg-red-100" />
                Occupied
              </span>
            </div>
          </div>

          {loadingDesks ? (
            <p className="text-sm text-slate-500">Loading live desk map...</p>
          ) : (
            <DeskGrid desks={desks} readonly />
          )}
        </DashboardCard>
      ) : null}

      {activeTab === 'summary' ? (
        <section>
          <DashboardCard>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Present Employees</h2>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold uppercase tracking-wide text-slate-950 transition hover:bg-cyan-200 sm:w-auto"
              >
                Export to CSV
              </button>
            </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.16em] text-slate-500 dark:border-emerald-300/10">
                <tr>
                  <th className="px-4 py-3 font-semibold">Employee Name</th>
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Desk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-emerald-300/10">
                {presentEmployees.length === 0 ? (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-500" colSpan="4">
                      No present employees for today.
                    </td>
                  </tr>
                ) : (
                  presentEmployees.map((row) => (
                    <tr key={row.attendanceId}>
                      <td className="px-4 py-4 font-medium text-slate-950 dark:text-slate-100">{row.name}</td>
                      <td className="px-4 py-4 text-slate-700 dark:text-slate-300">{row.employee_id}</td>
                      <td className="px-4 py-3">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="px-4 py-4 text-slate-700 dark:text-slate-300">{row.desk || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </DashboardCard>
        </section>
      ) : null}
    </div>
  );
}
