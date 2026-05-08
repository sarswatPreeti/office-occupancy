export function getDashboardThemeClasses() {
  return {
    frame: 'min-h-screen bg-slate-100 p-0 text-slate-950 dark:bg-slate-700 dark:text-slate-100 lg:p-5',
    shell:
      'flex min-h-screen w-full overflow-hidden bg-white shadow-2xl shadow-slate-300/50 dark:bg-slate-950 dark:shadow-slate-950/40 lg:min-h-[calc(100vh-2.5rem)] lg:rounded-[2rem] lg:border lg:border-slate-200 dark:lg:border-emerald-300/10',
    rail:
      'hidden w-24 shrink-0 border-r border-slate-200 bg-white px-4 py-6 dark:border-emerald-300/10 dark:bg-slate-950/95 lg:flex lg:flex-col lg:items-center',
    canvas:
      'flex min-w-0 flex-1 flex-col bg-slate-50 dark:bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.12),_transparent_32%),linear-gradient(135deg,_#041413_0%,_#061c1a_42%,_#020617_100%)]',
    mobileHeader:
      'sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 text-slate-950 backdrop-blur dark:border-emerald-300/10 dark:bg-slate-950/95 dark:text-slate-100 lg:hidden',
    topBar: 'hidden items-center justify-between border-b border-slate-200 px-8 py-5 dark:border-emerald-300/10 lg:flex',
    card:
      'rounded-2xl border border-slate-200 bg-white p-5 text-slate-950 shadow-xl shadow-slate-200/70 dark:border-emerald-400/15 dark:bg-slate-900/80 dark:text-slate-100 dark:shadow-2xl dark:shadow-emerald-950/20',
    cardSoft: 'rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-emerald-300/10 dark:bg-slate-950/50',
  };
}
