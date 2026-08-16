import { useEffect, useState } from 'react';
import api from '@/api/client';
import LiveMap from '@/components/LiveMap';
import { CardSkeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';

export default function MapPage() {
  const { socket } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/complaints/map');
      setComplaints(data.complaints);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => load();
    socket.on('complaint:created', refresh);
    socket.on('complaint:updated', refresh);
    return () => {
      socket.off('complaint:created', refresh);
      socket.off('complaint:updated', refresh);
    };
  }, [socket]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl text-forest dark:text-leaf">Live city map</h1>
        <p className="text-sm text-ink/60 dark:text-white/60">Clustered pins · heatmap toggle · updates in realtime</p>
      </div>
      {loading ? <CardSkeleton className="h-[420px]" /> : <LiveMap complaints={complaints} height="70vh" />}
    </div>
  );
}
