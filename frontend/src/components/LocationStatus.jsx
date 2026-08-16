import { motion } from 'framer-motion';
import { MapPin, RefreshCw, ExternalLink, Copy, Crosshair, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { accuracyColor } from '@/hooks/useGeolocation';
import { cn } from '@/lib/utils';

export default function LocationStatus({ geo, compact = false, className }) {
  const {
    lat,
    lng,
    accuracy,
    status,
    error,
    quality,
    mapsUrl,
    label,
    refresh,
    isReady,
    updatedAt,
  } = geo;

  async function copyCoords() {
    if (lat == null) return;
    try {
      await navigator.clipboard.writeText(`${lat},${lng}`);
    } catch {
      /* ignore */
    }
  }

  const pulse = status === 'locating';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'overflow-hidden rounded-2xl border border-forest/10 bg-gradient-to-br from-white/90 to-sand/80 shadow-sm backdrop-blur dark:from-white/10 dark:to-white/5 dark:border-white/10',
        className
      )}
    >
      <div className="flex items-start gap-3 p-3 sm:p-4">
        <div
          className={cn(
            'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest text-white',
            pulse && 'animate-pulse'
          )}
        >
          <Crosshair size={18} />
          {isReady && (
            <span
              className={cn(
                'absolute -right-1 -top-1 h-3 w-3 rounded-full ring-2 ring-white dark:ring-[#0a1210]',
                quality === 'excellent' || quality === 'good' ? 'bg-leaf' : quality === 'fair' ? 'bg-amber-warn' : 'bg-coral'
              )}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-forest dark:text-leaf">Live GPS</p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                status === 'ready' && 'bg-leaf/15 text-moss dark:text-leaf',
                status === 'locating' && 'bg-moss/15 text-moss',
                (status === 'denied' || status === 'error' || status === 'unavailable') &&
                  'bg-coral/15 text-coral'
              )}
            >
              {status}
            </span>
            {isReady && (
              <span className={cn('text-[10px] font-semibold uppercase', accuracyColor(quality))}>
                {quality} · ±{Math.round(accuracy || 0)}m
              </span>
            )}
          </div>

          {isReady ? (
            <p className="mt-1 truncate font-mono text-xs text-ink/70 dark:text-white/70">{label}</p>
          ) : (
            <p className="mt-1 flex items-start gap-1 text-xs text-ink/60 dark:text-white/60">
              {(status === 'denied' || status === 'error') && <ShieldAlert size={12} className="mt-0.5 shrink-0 text-coral" />}
              {error || (status === 'locating' ? 'Locking satellites… allow location when prompted' : 'Waiting for GPS')}
            </p>
          )}

          {!compact && updatedAt && isReady && (
            <p className="mt-0.5 text-[10px] text-ink/40 dark:text-white/40">
              Updated {new Date(updatedAt).toLocaleTimeString()}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-forest/5 px-3 py-2 dark:border-white/5">
        <Button type="button" size="sm" variant="secondary" onClick={refresh}>
          <RefreshCw size={13} /> Retry
        </Button>
        {isReady && (
          <>
            <Button type="button" size="sm" variant="ghost" onClick={copyCoords}>
              <Copy size={13} /> Copy
            </Button>
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noreferrer">
                <Button type="button" size="sm" variant="ghost">
                  <ExternalLink size={13} /> Maps
                </Button>
              </a>
            )}
          </>
        )}
        {lat != null && (
          <span className="ml-auto inline-flex items-center gap-1 self-center text-[10px] text-ink/45 dark:text-white/40">
            <MapPin size={10} /> pinned to complaint
          </span>
        )}
      </div>

      {isReady && !compact && (
        <div className="border-t border-forest/5 dark:border-white/5">
          <iframe
            title="Your location"
            className="h-36 w-full"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01}%2C${lat - 0.008}%2C${lng + 0.01}%2C${lat + 0.008}&layer=mapnik&marker=${lat}%2C${lng}`}
          />
        </div>
      )}
    </motion.div>
  );
}
