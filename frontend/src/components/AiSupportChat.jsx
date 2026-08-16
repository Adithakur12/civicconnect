import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, MessageCircle, Send, X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { aiChatTurn } from '@/lib/aiAssist';
import api from '@/api/client';

export default function AiSupportChat() {
  const { t, lang } = useLanguage();
  const { user, token, refreshUser } = useAuth();
  const navigate = useNavigate();
  const geoLive = useGeolocation({ enabled: true, watch: true });
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState(null);
  const [readyToFile, setReadyToFile] = useState(false);
  const [filing, setFiling] = useState(false);
  const bottomRef = useRef(null);

  const geo = { lat: geoLive.lat, lng: geoLive.lng };

  useEffect(() => {
    if (!open || messages.length) return;
    setMessages([{ role: 'assistant', text: t('chatWelcome') }]);
  }, [open, lang]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, readyToFile]);

  function push(role, text) {
    setMessages((m) => [...m, { role, text }]);
  }

  async function send() {
    const text = input.trim();
    if (!text) return;
    setInput('');
    push('user', text);
    const result = aiChatTurn({
      message: text,
      history: [...messages, { role: 'user', text }],
      lang,
      geo,
    });
    push('assistant', result.reply);
    if (result.draft) setDraft(result.draft);
    setReadyToFile(!!result.readyToFile);
    if (result.openContacts) {
      setTimeout(() => navigate('/contacts'), 600);
    }
  }

  async function autoFile() {
    if (!token || !user) {
      push('assistant', t('needLogin'));
      navigate('/login');
      return;
    }
    if (!draft) return;
    setFiling(true);
    try {
      let photo_url = null;
      // optional blank — AI can file with GPS text evidence
      const { data } = await api.post('/complaints', {
        title: draft.title,
        description: draft.description,
        category: draft.category,
        lat: draft.lat ?? geo.lat,
        lng: draft.lng ?? geo.lng,
        address:
          draft.lat || geo.lat
            ? `AI auto-file GPS ${(draft.lat ?? geo.lat).toFixed?.(5) || draft.lat},${(draft.lng ?? geo.lng).toFixed?.(5) || draft.lng}`
            : 'AI auto-file (location pending)',
        photo_url,
        ai_category: draft.category,
        ai_confidence: draft.confidence ?? draft.ai_confidence,
        ai_source: 'civicassist-chat',
        force_create: true,
      });
      if (data.gamification) refreshUser({ civic_score: data.gamification.score, badges: data.gamification.badges });
      push('assistant', `${t('filed')}: ${data.complaint.public_id}`);
      setReadyToFile(false);
      setDraft(null);
      setTimeout(() => {
        setOpen(false);
        navigate('/my-complaints');
      }, 900);
    } catch (err) {
      push('assistant', err.response?.data?.error || 'Could not file — try the manual form.');
    } finally {
      setFiling(false);
    }
  }

  return (
    <>
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-forest to-moss text-white shadow-lg shadow-moss/40 ring-2 ring-leaf/40"
        aria-label={t('aiChat')}
      >
        <MessageCircle size={22} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-24 right-4 z-50 flex h-[min(70vh,560px)] w-[min(100vw-2rem,380px)] flex-col overflow-hidden rounded-3xl border border-forest/15 bg-sand/95 shadow-2xl backdrop-blur dark:border-white/10 dark:bg-[#0f1714]/95"
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-forest via-moss to-forest px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Bot size={18} />
                <div>
                  <p className="text-sm font-semibold">{t('aiChat')}</p>
                  <p className="text-[10px] text-white/70">
                    CivicAssist · {geoLive.isReady ? `GPS ±${Math.round(geoLive.accuracy || 0)}m` : 'acquiring GPS…'}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                    m.role === 'user'
                      ? 'ml-auto bg-forest text-white'
                      : 'bg-white/80 text-ink dark:bg-white/10 dark:text-sand'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <Sparkles size={12} className="mb-1 inline text-moss dark:text-leaf" />
                  )}{' '}
                  {m.text}
                </div>
              ))}
              {readyToFile && (
                <div className="rounded-2xl border border-leaf/40 bg-leaf/10 p-3 text-sm">
                  <p className="font-semibold">{t('confirmFile')}</p>
                  {draft && (
                    <p className="mt-1 text-xs text-ink/60 dark:text-white/60">
                      {draft.category} · {draft.title}
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" disabled={filing} onClick={autoFile}>
                      {filing ? t('filing') : t('yesFile')}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setReadyToFile(false)}>
                      {t('cancel')}
                    </Button>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="flex gap-2 border-t border-forest/10 p-3 dark:border-white/10">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder={t('chatPlaceholder')}
                className="h-11 flex-1 rounded-xl border border-forest/15 bg-white/80 px-3 text-sm outline-none focus:ring-2 focus:ring-moss dark:bg-white/5 dark:border-white/15"
              />
              <Button size="icon" onClick={send} aria-label={t('chatSend')}>
                <Send size={16} />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
