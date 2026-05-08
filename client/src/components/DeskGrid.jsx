function getRowLabel(label = '') {
  return String(label).match(/^[A-Za-z]+/)?.[0] || 'Desks';
}

function groupDesksByRow(desks) {
  return desks.reduce((groups, desk) => {
    const row = getRowLabel(desk.label || desk.id);

    if (!groups[row]) {
      groups[row] = [];
    }

    groups[row].push(desk);
    return groups;
  }, {});
}

export default function DeskGrid({ desks = [], onSelectDesk, readonly = false }) {
  const groupedDesks = groupDesksByRow(desks);
  const rows = Object.keys(groupedDesks).sort();

  if (desks.length === 0) {
    return <p className="text-sm text-slate-500">No desks available.</p>;
  }

  return (
    <div className="space-y-5">
      {rows.map((row) => (
        <section key={row}>
          <h2 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-400">{row}</h2>
          <div className="grid grid-cols-5 gap-3">
            {groupedDesks[row].map((desk) => {
              const isFree = desk.status === 'free';
              const isClickable = isFree && !readonly && onSelectDesk;

              return (
                <button
                  key={desk.id}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => onSelectDesk?.(desk)}
                  className={`flex h-20 w-20 items-center justify-center rounded-lg border-2 text-center text-sm font-semibold transition ${
                    isFree
                      ? 'border-green-500 bg-white text-green-700 hover:bg-green-50 disabled:cursor-default disabled:hover:bg-white dark:bg-slate-950 dark:text-green-200 dark:hover:bg-green-500/10 dark:disabled:hover:bg-slate-950'
                      : 'cursor-not-allowed border-red-500/40 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200'
                  }`}
                  title={
                    isFree
                      ? `${desk.label} is free`
                      : `${desk.label} is occupied${desk.occupiedBy ? ` by ${desk.occupiedBy}` : ''}`
                  }
                >
                  <span>
                    <span className="block">{desk.label}</span>
                    {!isFree ? <span className="block text-xs font-medium">Occupied</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
