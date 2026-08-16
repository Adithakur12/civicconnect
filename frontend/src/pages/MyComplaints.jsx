import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import api from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import BeforeAfterSlider from '@/components/BeforeAfterSlider';
import { ensureNotificationPermission, notify } from '@/lib/notifications';

const tone = (priority) =>
  priority === 'critical' ? 'critical' : priority === 'high' ? 'high' : priority === 'low' ? 'muted' : 'default';

export default function MyComplaints() {
  const { socket } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/complaints?mine=true');
      setItems(data.complaints);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    ensureNotificationPermission();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onStatus = (payload) => {
      notify('Complaint update', { body: payload.message });
      load();
    };
    const onUpdated = () => load();
    socket.on('complaint:status', onStatus);
    socket.on('complaint:updated', onUpdated);
    return () => {
      socket.off('complaint:status', onStatus);
      socket.off('complaint:updated', onUpdated);
    };
  }, [socket]);

  async function openDetail(id) {
    const { data } = await api.get(`/complaints/${id}`);
    setSelected(data.complaint);
    setHistory(data.history);
  }

  async function feedback(rating) {
    await api.post(`/complaints/${selected.id}/feedback`, { rating });
    openDetail(selected.id);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl text-forest dark:text-leaf">My complaints</h1>
        <p className="text-sm text-ink/60 dark:text-white/60">Live status via WebSocket · browser notifications on change</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink/50">No complaints yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((c, i) => (
            <motion.button
              key={c.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => openDetail(c.id)}
              className="w-full rounded-2xl border border-forest/10 bg-white/70 p-4 text-left transition hover:border-moss/40 dark:bg-white/5 dark:border-white/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-moss">{c.public_id}</p>
                  <p className="font-semibold">{c.title}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={tone(c.priority)}>{c.priority}</Badge>
                  <Badge tone="muted">{c.status}</Badge>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-ink/60 dark:text-white/60">{c.description}</p>
              <p className="mt-2 text-xs text-ink/40">+{c.upvote_count} community</p>
            </motion.button>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setSelected(null)}>
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-sand p-5 dark:bg-[#121a17]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-semibold text-moss">{selected.public_id}</p>
            <h2 className="font-display text-2xl">{selected.title}</h2>
            <p className="mt-2 text-sm text-ink/70 dark:text-white/70">{selected.description}</p>

            {selected.photo_url && selected.after_photo_url ? (
              <div className="mt-4">
                <BeforeAfterSlider before={selected.photo_url} after={selected.after_photo_url} />
              </div>
            ) : (
              selected.photo_url && (
                <img src={selected.photo_url} alt="" className="mt-4 max-h-48 w-full rounded-2xl object-cover" />
              )
            )}

            <ol className="relative mt-6 space-y-4 border-l border-forest/20 pl-4 dark:border-white/20">
              {history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-leaf" />
                  <p className="text-sm font-semibold capitalize">{h.status}</p>
                  <p className="text-xs text-ink/50">{h.note || '—'} · {new Date(h.created_at).toLocaleString()}</p>
                </li>
              ))}
            </ol>

            {selected.status === 'resolved' && !selected.citizen_feedback && (
              <div className="mt-4 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button key={n} size="sm" variant="secondary" onClick={() => feedback(n)}>
                    {n}★
                  </Button>
                ))}
              </div>
            )}

            <Button className="mt-4 w-full" variant="secondary" onClick={() => setSelected(null)}>
              Close
            </Button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
