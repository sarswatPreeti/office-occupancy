import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { DashboardCard } from '../components/DashboardWidgets.jsx';
import DeskGrid from '../components/DeskGrid.jsx';
import { api } from '../utils/api.js';
import { getFirebaseDb } from '../utils/firebase.js';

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

export default function DeskSelection() {
  const navigate = useNavigate();
  const [desks, setDesks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [selecting, setSelecting] = useState(false);

  const loadInitialState = useCallback(async () => {
    setLoading(true);

    try {
      const [statusResponse, desksResponse] = await Promise.all([api.get('/attendance/my-status'), api.get('/desks')]);
      const status = statusResponse.data.data;

      if (status?.desk_id) {
        navigate('/dashboard', { replace: true });
        return;
      }

      setDesks(sortDesks(desksResponse.data));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to load desks');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  useEffect(() => {
    const db = getFirebaseDb();
    const desksQuery = query(collection(db, 'desks'), orderBy('label', 'asc'));

    const unsubscribe = onSnapshot(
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
      },
      () => {
        toast.error('Unable to listen for live desk updates');
      }
    );

    return () => unsubscribe();
  }, []);

  const handleConfirmSelection = async () => {
    if (!selectedDesk) {
      return;
    }

    setSelecting(true);

    try {
      await api.post('/desks/select', {
        deskId: selectedDesk.id,
      });
      toast.success(`Desk ${selectedDesk.label} selected`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to select desk');
    } finally {
      setSelecting(false);
      setSelectedDesk(null);
    }
  };

  return (
    <div className="w-full space-y-7">
      <section>
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-300">Workspace Map</p>
        <h1 className="mt-3 text-3xl font-semibold uppercase tracking-[0.18em] text-slate-950 dark:text-slate-100 sm:text-4xl">Select a Desk</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Choose an available desk after your check-in is approved.</p>
      </section>

      <DashboardCard>
        {loading ? (
          <p className="text-sm text-slate-500">Loading desks...</p>
        ) : (
          <DeskGrid desks={desks} onSelectDesk={setSelectedDesk} />
        )}
      </DashboardCard>

      {selectedDesk ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <section className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-emerald-300/20 dark:bg-slate-950">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-100">Confirm desk {selectedDesk.label}?</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">This will reserve the desk for your approved attendance today.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedDesk(null)}
                disabled={selecting}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-500 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSelection}
                disabled={selecting}
                className="rounded-xl bg-cyan-300 px-4 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:bg-cyan-300/50"
              >
                {selecting ? 'Selecting' : 'Confirm'}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
