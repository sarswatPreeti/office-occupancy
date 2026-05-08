import { NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import OfficeAssistant from './OfficeAssistant.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../hooks/useTheme.js';
import { getAppNavItems, getUserInitials } from '../utils/navigation.js';
import { getDashboardThemeClasses } from '../utils/themeClasses.js';

function RoleBadge({ role }) {
  const isAdmin = role === 'admin';

  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
        isAdmin
          ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-200'
          : 'border-green-200 bg-green-50 text-green-700 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-200'
      }`}
    >
      {role || 'employee'}
    </span>
  );
}

function NavItem({ item }) {
  const glyphs = {
    '/admin': 'AD',
    '/dashboard': 'DB',
    '/desks': 'DS',
    '/me': 'ME',
  };

  return (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        `group flex h-12 w-12 items-center justify-center rounded-2xl border text-xs font-bold transition ${
          isActive
            ? 'border-blue-500/40 bg-blue-600 text-white shadow-lg shadow-blue-200/40 dark:border-cyan-300/50 dark:bg-cyan-300/20 dark:text-cyan-100 dark:shadow-cyan-950/40'
            : 'border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-100 hover:text-slate-950 dark:text-emerald-500 dark:hover:border-emerald-300/20 dark:hover:bg-emerald-300/10 dark:hover:text-emerald-100'
        }`
      }
      title={item.label}
    >
      {glyphs[item.path] || item.label.slice(0, 2).toUpperCase()}
    </NavLink>
  );
}

export default function AppLayout({ children }) {
  const { logout, user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navItems = getAppNavItems(user?.role);
  const themeClasses = getDashboardThemeClasses();
  const initials = getUserInitials(user);
  const displayName = user?.name || 'Office user';
  const employeeId = user?.employee_id || user?.employeeId || '-';

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className={themeClasses.frame}>
      <div className={themeClasses.shell}>
        <aside className={themeClasses.rail}>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-600/20 bg-emerald-50 text-sm font-black text-emerald-700 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-200">
            OO
          </div>

          <nav className="mt-24 flex flex-col gap-4" aria-label="App navigation">
            {navItems.map((item) => (
              <NavItem key={item.path} item={item} />
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-4">
            <ThemeToggle
              isDark={isDark}
              onToggle={toggleTheme}
              showLabel={false}
              className="h-12 w-12 justify-center rounded-2xl border-emerald-300/10 bg-transparent p-0"
            />
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-300/30 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:border-rose-300/10 dark:text-rose-400 dark:hover:bg-rose-300/10 dark:hover:text-rose-100"
              title="Logout"
            >
              LO
            </button>
          </div>
        </aside>

        <div className={themeClasses.canvas}>
          <header className={themeClasses.mobileHeader}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Office Occupancy</p>
                <p className="text-sm font-semibold text-slate-950 dark:text-slate-100">{displayName}</p>
              </div>
              <ThemeToggle isDark={isDark} onToggle={toggleTheme} showLabel={false} />
            </div>
            <nav className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Mobile app navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${
                      isActive
                        ? 'bg-blue-600 text-white dark:bg-cyan-300/20 dark:text-cyan-100'
                        : 'bg-slate-100 text-slate-700 dark:bg-emerald-300/10 dark:text-emerald-200'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </header>

          <div className={themeClasses.topBar}>
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-blue-700 dark:bg-cyan-300/15 dark:text-cyan-100">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-100">{displayName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-500">{employeeId}</p>
              </div>
              <RoleBadge role={user?.role} />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-emerald-600/20 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-100 dark:hover:bg-emerald-300/20"
            >
              Logout
            </button>
          </div>

          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">{children}</main>
          <OfficeAssistant />
        </div>
      </div>
    </div>
  );
}
