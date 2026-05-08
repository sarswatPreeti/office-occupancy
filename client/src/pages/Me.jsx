import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { DashboardCard } from '../components/DashboardWidgets.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../hooks/useTheme.js';
import { api } from '../utils/api.js';
import { getUserInitials } from '../utils/navigation.js';
import { getDashboardThemeClasses } from '../utils/themeClasses.js';

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-slate-200 py-3 last:border-b-0 dark:border-emerald-300/10 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="text-sm font-semibold text-slate-950 dark:text-slate-100">{value || '-'}</dd>
    </div>
  );
}

export default function Me() {
  const { logout, user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      setLoading(true);

      try {
        const response = await api.get('/auth/me');

        if (isMounted) {
          setProfile(response.data?.data?.user || null);
        }
      } catch (error) {
        toast.error(error.response?.data?.error || 'Unable to load profile details');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const mergedUser = useMemo(
    () => ({
      ...user,
      ...profile,
    }),
    [profile, user]
  );
  const employeeId = mergedUser.employeeId || mergedUser.employee_id;
  const initials = getUserInitials({
    employee_id: employeeId,
    name: mergedUser.name,
  });
  const themeClasses = getDashboardThemeClasses();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="w-full space-y-7">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-300">Account Center</p>
          <h1 className="mt-3 text-3xl font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100 sm:text-4xl">
            Welcome, {mergedUser.name?.split(' ')[0] || 'User'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Review your verified profile, preferences, and session controls.</p>
        </div>
      </section>

      <DashboardCard>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-xl font-bold text-blue-700 dark:bg-cyan-300/15 dark:text-cyan-100">
              {initials}
            </div>
            <div>
              <h2 className="text-2xl font-semibold text-slate-950 dark:text-slate-100">{mergedUser.name || 'Profile'}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {loading ? 'Loading account details...' : `${mergedUser.role || 'employee'} account`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold uppercase tracking-wide text-slate-950 transition hover:bg-cyan-200"
          >
            Logout
          </button>
        </div>
      </DashboardCard>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <DashboardCard>
          <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">My Details</h2>
          <dl className="mt-4">
            <DetailRow label="Name" value={mergedUser.name} />
            <DetailRow label="Employee ID" value={employeeId} />
            <DetailRow label="Mobile" value={mergedUser.mobile} />
            <DetailRow label="Role" value={mergedUser.role} />
            <DetailRow label="Firebase UID" value={mergedUser.firebaseUid || mergedUser.userId} />
          </dl>
        </DashboardCard>

        <DashboardCard>
          <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Preferences</h2>
          <div className={`mt-4 ${themeClasses.cardSoft}`}>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-100">Theme mode</p>
            <p className="mt-1 text-sm text-slate-500">
              Current mode: <span className="font-semibold">{isDark ? 'Dark' : 'Light'}</span>
            </p>
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} className="mt-4 w-full justify-between" />
          </div>
          <div className="mt-4 rounded-xl border border-cyan-600/20 bg-cyan-50 p-4 text-sm text-cyan-700 dark:border-cyan-300/20 dark:bg-cyan-300/10 dark:text-cyan-100">
            Your role and phone number are verified by Firebase and Firestore before protected pages load.
          </div>
        </DashboardCard>
      </div>
    </div>
  );
}
