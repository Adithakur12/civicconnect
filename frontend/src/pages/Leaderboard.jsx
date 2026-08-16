import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import api from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/skeleton';

export default function Leaderboard() {
  const { user } = useAuth();
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/complaints/stats/leaderboard')
      .then((r) => setLeaders(r.data.leaders))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl text-forest dark:text-leaf">Civic score</h1>
        <p className="text-sm text-ink/60 dark:text-white/60">Earn points for verified reports & upvotes · badges by ward</p>
      </div>

      {user && (
        <div className="rounded-3xl bg-gradient-to-br from-forest to-moss p-6 text-white">
          <p className="text-sm text-white/70">Your score</p>
          <p className="font-display text-5xl">{user.civic_score || 0}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(user.badges || []).map((b) => (
              <Badge key={b} className="bg-white/15 text-white">
                {b.replaceAll('_', ' ')}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <CardSkeleton />
      ) : (
        <div className="space-y-2">
          {leaders.map((l, i) => (
            <motion.div
              key={`${l.name}-${i}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center gap-3 rounded-2xl border border-forest/10 bg-white/70 px-4 py-3 dark:bg-white/5 dark:border-white/10"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-forest/10 text-sm font-bold text-forest dark:bg-leaf/15 dark:text-leaf">
                {i < 3 ? <Trophy size={16} /> : i + 1}
              </div>
              <div className="flex-1">
                <p className="font-semibold">{l.name}</p>
                <p className="text-xs text-ink/50">
                  {l.ward_name || 'City'} · {l.reports} reports
                </p>
              </div>
              <p className="font-semibold text-moss dark:text-leaf">{l.civic_score}</p>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
