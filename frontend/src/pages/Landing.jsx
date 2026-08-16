import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { ArrowRight, Languages, Moon, Sun } from 'lucide-react';
import api from '@/api/client';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

function TickerStat({ label, value }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const controls = animate(mv, value || 0, { duration: 1.1, ease: 'easeOut' });
    const unsub = rounded.on('change', setDisplay);
    return () => {
      controls.stop();
      unsub();
    };
  }, [value, mv, rounded]);

  return (
    <div>
      <p className="font-display text-3xl tracking-tight text-white md:text-4xl">{display}</p>
      <p className="mt-0.5 text-xs text-white/65 sm:text-sm">{label}</p>
    </div>
  );
}

function HeroVideo() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    const tryPlay = () => {
      const p = el.play();
      if (p?.catch) p.catch(() => {});
    };
    tryPlay();
    el.addEventListener('canplay', tryPlay);
    const onVis = () => {
      if (!document.hidden) tryPlay();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      el.removeEventListener('canplay', tryPlay);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/hero-build.jpg)' }}
        aria-hidden
      />
      <video
        ref={ref}
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/hero-build.jpg"
      >
        <source src="/hero-build.mp4" type="video/mp4" />
      </video>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { dark, toggle } = useTheme();
  const { t, lang, setLang, locales } = useLanguage();
  const [stats, setStats] = useState({ active: 0, resolvedThisWeek: 0, total: 0 });

  useEffect(() => {
    const load = () =>
      api
        .get('/complaints/stats/live')
        .then((r) => setStats(r.data))
        .catch(() => {});
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, []);

  const cta = user ? (user.role === 'officer' ? '/officer' : '/report') : '/login';

  return (
    <div className="min-h-screen overflow-x-hidden bg-ink">
      <section className="relative min-h-[100svh] overflow-hidden">
        <HeroVideo />
        <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(6,16,24,0.88)_0%,rgba(12,45,72,0.62)_48%,rgba(6,16,24,0.4)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#061018] via-transparent to-[#061018]/30" />

        <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col px-4 pb-8 pt-5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-2xl text-white drop-shadow md:text-3xl">{t('brand')}</p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <label className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-xs text-white backdrop-blur">
                <Languages size={12} />
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="max-w-[6rem] bg-transparent outline-none"
                  aria-label={t('language')}
                >
                  {locales.map((l) => (
                    <option key={l.code} value={l.code} className="text-ink">
                      {l.native}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggle}
                className="text-white hover:bg-white/10"
                aria-label="Toggle theme"
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </Button>
              <Link to={user ? cta : '/login'}>
                <Button size="sm" className="bg-white text-forest hover:bg-leaf hover:text-ink">
                  {user ? t('openApp') : t('signIn')}
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-auto mb-10 max-w-xl lg:mb-14">
            <motion.h1
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="font-display text-[2.6rem] leading-[1.05] text-white sm:text-5xl md:text-6xl"
            >
              {t('tagline')}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.55 }}
              className="mt-4 max-w-md text-base text-white/85 sm:text-lg"
            >
              {t('subtitle')}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22 }}
              className="mt-8 flex flex-wrap gap-3"
            >
              <Link to={cta}>
                <Button size="lg" className="bg-leaf text-ink hover:bg-white">
                  {user ? t('openApp') : t('start')} <ArrowRight size={18} />
                </Button>
              </Link>
              <Link to="/transparency">
                <Button
                  size="lg"
                  variant="secondary"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                >
                  {t('transparency')}
                </Button>
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="grid grid-cols-3 gap-3 border-t border-white/15 pt-5 sm:gap-6"
          >
            <TickerStat label={t('activeIssues')} value={stats.active} />
            <TickerStat label={t('resolvedWeek')} value={stats.resolvedThisWeek} />
            <TickerStat label={t('totalReports')} value={stats.total} />
          </motion.div>
        </div>
      </section>

      <section className="relative bg-sand px-4 py-20 dark:bg-[#070e14] sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-3xl text-forest dark:text-leaf md:text-4xl">
            Built for the street, not the desk
          </h2>
          <p className="mt-3 max-w-xl text-ink/65 dark:text-white/60">
            Live camera GPS, AI auto-file, and open city stats — so citizens and officers move faster together.
          </p>

          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              {
                title: t('liveCamera'),
                body: 'Point, lock GPS, stamp the frame — evidence that maps to the exact spot.',
              },
              {
                title: t('aiChat'),
                body: 'Speak or type in your language. CivicAssist categorizes and can file for you.',
              },
              {
                title: t('departments'),
                body: 'Official helplines with Call, Maps, and WhatsApp — from Google & public portals.',
              },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.08 }}
                className="space-y-2"
              >
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-moss dark:text-leaf">
                  0{i + 1}
                </p>
                <h3 className="text-lg font-semibold text-forest dark:text-sand">{item.title}</h3>
                <p className="text-sm leading-relaxed text-ink/60 dark:text-white/55">{item.body}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-14 flex flex-wrap gap-3">
            <Link to="/contacts">
              <Button variant="secondary">{t('contacts')}</Button>
            </Link>
            <Link to={cta}>
              <Button>
                {t('start')} <ArrowRight size={16} />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-forest/10 bg-sand px-4 py-8 text-center text-xs text-ink/45 dark:border-white/10 dark:bg-[#070e14] dark:text-white/40">
        © {new Date().getFullYear()} {t('brand')} — civic reporting, open and live
      </footer>
    </div>
  );
}
