import { getThemeToggleState } from '../utils/theme.js';

export default function ThemeToggle({ className = '', isDark, onToggle, showLabel = true }) {
  const state = getThemeToggleState(isDark ? 'dark' : 'light');

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={state.ariaLabel}
      aria-pressed={state.checked}
      className={`inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white p-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-emerald-300/20 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:bg-emerald-300/10 ${className}`}
    >
      {showLabel ? <span className="pl-3">{state.label}</span> : null}
      <span className="relative h-8 w-16 rounded-full border border-slate-200 bg-slate-100 dark:border-emerald-300/20 dark:bg-slate-900">
        <span
          className={`absolute top-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shadow-lg transition ${
            state.checked
              ? 'left-9 bg-cyan-300 text-slate-950 shadow-cyan-950/40'
              : 'left-1 bg-amber-200 text-slate-950 shadow-amber-950/30'
          }`}
        >
          {state.checked ? 'D' : 'L'}
        </span>
      </span>
    </button>
  );
}
