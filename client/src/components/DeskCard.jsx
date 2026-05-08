export default function DeskCard({ desk }) {
  const isFree = desk.status === 'free';

  return (
    <button
      type="button"
      disabled={!isFree}
      className={`aspect-square rounded-lg border text-sm font-semibold transition ${
        isFree
          ? 'border-green-300 bg-green-100 text-green-800 hover:bg-green-200'
          : 'border-red-300 bg-red-100 text-red-800'
      }`}
      title={isFree ? 'Free desk' : `Occupied by ${desk.employeeName || 'employee'}`}
    >
      {desk.label}
    </button>
  );
}
