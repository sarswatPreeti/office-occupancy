import { useEffect, useState } from 'react';
import { api } from '../utils/api.js';

export function useDesks() {
  const [desks, setDesks] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadDesks = async () => {
      setLoading(true);

      try {
        const response = await api.get('/desks');
        setDesks(Array.isArray(response.data) ? response.data : response.data.data.desks);
      } catch {
        setDesks([]);
      } finally {
        setLoading(false);
      }
    };

    loadDesks();
  }, []);

  return { desks, loading };
}
