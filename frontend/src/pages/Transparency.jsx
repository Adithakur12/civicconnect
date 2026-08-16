import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '@/api/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export default function Transparency() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/complaints/stats/transparency').then((r) => setData(r.data));
  }, []);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#1F6F5422,transparent_50%)]">
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link to="/" className="font-display text-2xl text-forest dark:text-leaf">
              CivicConnect
            </Link>
            <h1 className="mt-4 font-display text-4xl text-forest dark:text-leaf">Public transparency</h1>
            <p className="mt-2 max-w-xl text-ink/65 dark:text-white/65">
              No login. Anonymized city-wide stats, ward performance, and civic leaderboard — trust by default.
            </p>
          </div>
          <Link to="/login">
            <Button>Report an issue</Button>
          </Link>
        </div>

        {!data ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : (
          <>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-display text-5xl text-moss dark:text-leaf"
            >
              {data.avgResolutionHours}h
              <span className="ml-3 text-lg font-sans font-medium text-ink/50 dark:text-white/50">
                avg resolution
              </span>
            </motion.p>

            <section>
              <h2 className="text-lg font-semibold">By status</h2>
              <div className="mt-3 flex flex-wrap gap-3">
                {data.byStatus.map((s) => (
                  <div key={s.status} className="rounded-2xl border border-forest/10 px-4 py-3 dark:border-white/10">
                    <p className="text-2xl font-semibold">{s.count}</p>
                    <p className="text-xs capitalize text-ink/50">{s.status}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold">Ward leaderboard</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-ink/50">
                    <tr>
                      <th className="py-2">Ward</th>
                      <th>Total</th>
                      <th>Resolved</th>
                      <th>Avg hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byWard.map((w) => (
                      <tr key={w.ward} className="border-t border-forest/10 dark:border-white/10">
                        <td className="py-2.5 font-medium">{w.ward}</td>
                        <td>{w.total}</td>
                        <td>{w.resolved}</td>
                        <td>{w.avg_hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold">Citizen civic scores</h2>
              <ol className="mt-3 space-y-2">
                {data.leaderboard.map((u, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between rounded-xl border border-forest/10 px-3 py-2 dark:border-white/10"
                  >
                    <span>
                      #{i + 1} {u.name}
                    </span>
                    <span className="font-semibold text-moss dark:text-leaf">{u.civic_score} pts</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
