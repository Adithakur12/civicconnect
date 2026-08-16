import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, LogOut, Map, Moon, Sun, Trophy, PlusCircle, Shield, Phone, Languages } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { t, lang, setLang, locales } = useLanguage();
  const navigate = useNavigate();

  if (!user) return null;

  const links =
    user.role === 'officer' || user.role === 'admin'
      ? [
          { to: '/officer', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/map', label: t('map'), icon: Map },
          { to: '/contacts', label: t('contacts'), icon: Phone },
          { to: '/transparency', label: 'Public', icon: Shield },
        ]
      : [
          { to: '/report', label: t('report'), icon: PlusCircle },
          { to: '/my-complaints', label: t('myIssues'), icon: LayoutDashboard },
          { to: '/map', label: t('map'), icon: Map },
          { to: '/contacts', label: t('contacts'), icon: Phone },
          { to: '/leaderboard', label: t('score'), icon: Trophy },
        ];

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-0 z-40 border-b border-forest/10 bg-sand/80 backdrop-blur-md dark:border-white/10 dark:bg-[#0a1210]/80"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="font-display text-xl tracking-tight text-forest dark:text-leaf">
          {t('brand')}
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-ink/70 hover:bg-forest/5 dark:text-sand/70 dark:hover:bg-white/5',
                  isActive && 'bg-forest/10 text-forest dark:bg-leaf/15 dark:text-leaf'
                )
              }
            >
              <Icon size={16} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <label className="hidden items-center gap-1 rounded-lg border border-forest/10 px-2 py-1 text-xs sm:flex dark:border-white/10">
            <Languages size={12} />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="max-w-[5.5rem] bg-transparent outline-none"
              aria-label={t('language')}
            >
              {locales.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
          </label>
          {user.civic_score != null && (
            <span className="hidden text-xs font-semibold text-moss sm:inline dark:text-leaf">
              {t('score')} {user.civic_score}
            </span>
          )}
          <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut size={14} /> Out
          </Button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold',
                isActive ? 'bg-forest text-white' : 'bg-forest/5 text-forest dark:bg-white/10 dark:text-sand'
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </div>
    </motion.header>
  );
}
