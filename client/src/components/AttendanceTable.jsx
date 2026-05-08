import { formatTime } from '../utils/dateUtils.js';

export default function AttendanceTable({ records = [] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-100 text-slate-600">
          <tr>
            <th className="px-4 py-3 font-semibold">Name</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Desk</th>
            <th className="px-4 py-3 font-semibold">Check-in</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {records.map((record) => (
            <tr key={record.id}>
              <td className="px-4 py-3">{record.employeeName}</td>
              <td className="px-4 py-3 capitalize">{record.status}</td>
              <td className="px-4 py-3">{record.deskLabel || '-'}</td>
              <td className="px-4 py-3">{formatTime(record.checkIn)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
