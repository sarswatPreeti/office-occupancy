import { useEffect, useState } from 'react';
import { api } from '../utils/api.js';

export function useAttendance() {
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadAttendance = async () => {
      setLoading(true);

      try {
        const response = await api.get('/attendance/admin/all');
        setAttendance(response.data.data.attendance);
      } catch {
        setAttendance([]);
      } finally {
        setLoading(false);
      }
    };

    loadAttendance();
  }, []);

  return { attendance, loading };
}
