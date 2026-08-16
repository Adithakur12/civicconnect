import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Route, Radio } from 'lucide-react';
import api from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import LiveMap from '@/components/LiveMap';
import BeforeAfterSlider from '@/components/BeforeAfterSlider';

export default function OfficerDashboard() {
  const { socket } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(null);
  const [route, setRoute] = useState([]);
  const [editing, setEditing] = useState(null);
  const [afterUrl, setAfterUrl] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('acknowledged');

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/complaints?active=true');
      setItems(data.complaints);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (c) => {
      setFlash(c);
      setItems((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
      setTimeout(() => setFlash(null), 4000);
    };
    const onUpd = (c) => {
      setItems((prev) => prev.map((x) => (x.id === c.id ? c : x)));
    };
    socket.on('complaint:new', onNew);
    socket.on('complaint:created', onNew);
    socket.on('complaint:updated', onUpd);
    return () => {
      socket.off('complaint:new', onNew);
      socket.off('complaint:created', onNew);
      socket.off('complaint:updated', onUpd);
    };
  }, [socket]);

  async function buildRoute() {
    let q = '';
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
      );
      q = `?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`;
    } catch {
      /* optional start point */
    }
    const { data } = await api.get(`/complaints/route/optimize${q}`);
    setRoute(data.route);
  }

  async function saveStatus() {
    const body = { status, note };
    if (afterUrl) body.after_photo_url = afterUrl;
    await api.patch(`/complaints/${editing.id}/status`, body);
    setEditing(null);
    setAfterUrl('');
    setNote('');
    load();
  }

  async function uploadAfter(file) {
    const fd = new FormData();
    fd.append('photo', file);
    const { data } = await api.post('/upload', fd);
    setAfterUrl(data.url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-forest dark:text-leaf">Officer desk</h1>
          <p className="flex items-center gap-1.5 text-sm text-ink/60 dark:text-white/60">
            <Radio size={14} className="text-leaf" /> Live updates — no refresh needed
          </p>
        </div>
        <Button onClick={buildRoute} variant="secondary">
          <Route size={16} /> Optimize today&apos;s route
        </Button>
      </div>

      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-leaf/40 bg-leaf/15 px-4 py-3 text-sm font-semibold text-forest dark:text-leaf"
          >
            New complaint: {flash.title} ({flash.public_id})
          </motion.div>
        )}
      </AnimatePresence>

      <LiveMap complaints={items} height="320px" />

      {route.length > 0 && (
        <div className="rounded-2xl border border-forest/10 bg-white/70 p-4 dark:bg-white/5 dark:border-white/10">
          <p className="mb-2 text-sm font-semibold">Suggested visit order (nearest-neighbor)</p>
          <ol className="space-y-1 text-sm">
            {route.map((r, i) => (
              <li key={r.id}>
                {i + 1}. {r.public_id} — {r.title}{' '}
                <Badge tone={r.priority === 'critical' ? 'critical' : 'default'}>{r.priority}</Badge>
              </li>
            ))}
          </ol>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-forest/10 bg-white/70 p-4 dark:bg-white/5 dark:border-white/10"
            >
              <div className="flex justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-moss">{c.public_id}</p>
                  <p className="font-semibold">{c.title}</p>
                </div>
                <Badge tone={c.priority === 'critical' ? 'critical' : c.priority === 'high' ? 'high' : 'default'}>
                  {c.priority}
                </Badge>
              </div>
              <p className="mt-1 text-xs capitalize text-ink/50">
                {c.status} · {c.category} · +{c.upvote_count}
              </p>
              {c.sla_breached && <p className="mt-1 text-xs font-semibold text-coral">SLA breached</p>}
              <Button size="sm" className="mt-3" onClick={() => { setEditing(c); setStatus('acknowledged'); }}>
                Update
              </Button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditing(null)}>
          <div
            className="w-full max-w-md space-y-3 rounded-3xl bg-sand p-5 dark:bg-[#121a17]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl">{editing.title}</h3>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <select
                className="h-11 w-full rounded-xl border border-forest/15 bg-white px-3 text-sm dark:bg-white/5 dark:border-white/15"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="acknowledged">Acknowledged</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Note</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note" />
            </div>
            {status === 'resolved' && (
              <div className="space-y-2">
                <Label>After photo (for before/after slider)</Label>
                <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadAfter(e.target.files[0])} />
                {editing.photo_url && afterUrl && (
                  <BeforeAfterSlider before={editing.photo_url} after={afterUrl} />
                )}
              </div>
            )}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={saveStatus}>
                Save
              </Button>
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
