import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Phone, MapPinned, Globe2, MessageCircle } from 'lucide-react';
import { DEPARTMENT_CONTACTS, mapsUrl, telUrl, waUrl } from '@/data/departmentContacts';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const CATS = ['all', 'municipal', 'electricity', 'water', 'roads', 'sanitation', 'emergency', 'grievance'];

export default function Departments() {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');

  const items = useMemo(() => {
    return DEPARTMENT_CONTACTS.filter((d) => {
      if (cat !== 'all' && d.category !== cat) return false;
      if (!q.trim()) return true;
      const hay = `${d.name} ${d.city} ${d.category} ${d.platforms?.join(' ')}`.toLowerCase();
      return hay.includes(q.toLowerCase());
    });
  }, [q, cat]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <h1 className="font-display text-3xl text-forest dark:text-leaf">{t('departments')}</h1>
        <p className="mt-1 text-sm text-ink/60 dark:text-white/60">
          Public helplines listed on Google, MyGov, municipal portals & national apps — call, Maps, or WhatsApp in one tap.
        </p>
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchContacts')} />

      <div className="flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              cat === c ? 'bg-forest text-white' : 'bg-forest/5 text-forest dark:bg-white/10 dark:text-sand'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((d, i) => {
          const wa = waUrl(d.phone);
          return (
            <motion.article
              key={d.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="interactive-card rounded-2xl border border-forest/10 bg-white/70 p-4 dark:bg-white/5 dark:border-white/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{d.name}</p>
                  <p className="text-xs text-ink/50 dark:text-white/50">
                    {d.city} · {d.category}
                  </p>
                </div>
                <Badge tone="muted">{d.phone}</Badge>
              </div>
              {d.hours && <p className="mt-2 text-xs text-moss dark:text-leaf">{d.hours}</p>}
              <div className="mt-2 flex flex-wrap gap-1">
                {(d.platforms || []).map((p) => (
                  <span key={p} className="rounded-md bg-forest/5 px-1.5 py-0.5 text-[10px] font-medium dark:bg-white/10">
                    {p}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={telUrl(d.phone)}>
                  <Button size="sm" variant="secondary">
                    <Phone size={14} /> {t('call')}
                  </Button>
                </a>
                <a href={mapsUrl(d.mapsQuery)} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="secondary">
                    <MapPinned size={14} /> {t('maps')}
                  </Button>
                </a>
                {d.website && (
                  <a href={d.website} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="ghost">
                      <Globe2 size={14} /> {t('website')}
                    </Button>
                  </a>
                )}
                {wa && (
                  <a href={wa} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="ghost">
                      <MessageCircle size={14} /> {t('whatsapp')}
                    </Button>
                  </a>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
