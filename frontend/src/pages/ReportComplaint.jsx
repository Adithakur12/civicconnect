import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, WifiOff, Bot, FileText, ScanLine, Camera } from 'lucide-react';
import api from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Label } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import LiveScan from '@/components/LiveScan';
import LiveCameraGeo from '@/components/LiveCameraGeo';
import LocationStatus from '@/components/LocationStatus';
import ArPinDrop from '@/components/ArPinDrop';
import VoiceComplaint from '@/components/VoiceComplaint';
import { CATEGORY_OPTIONS } from '@/lib/civicDetect';
import { aiChatTurn } from '@/lib/aiAssist';
import { saveDraft, isOnline, loadDrafts, clearDraft } from '@/lib/offlineDrafts';

const MODES = [
  { id: 'ai', icon: Bot, key: 'autoAi' },
  { id: 'camera', icon: Camera, key: 'liveCamera' },
  { id: 'scan', icon: ScanLine, label: 'Live Scan AI' },
  { id: 'form', icon: FileText, key: 'manualForm' },
];

export default function ReportComplaint() {
  const { refreshUser } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const geo = useGeolocation({ enabled: true, watch: true });
  const [mode, setMode] = useState('ai');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('other');
  const [confidence, setConfidence] = useState(0);
  const [aiSource, setAiSource] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duplicate, setDuplicate] = useState(null);
  const [online, setOnline] = useState(isOnline());
  const [drafts, setDrafts] = useState(loadDrafts());
  const [aiText, setAiText] = useState('');
  const [aiReply, setAiReply] = useState('');

  // Sync shared GPS → form fields (camera can override)
  useEffect(() => {
    if (geo.isReady) {
      setLat(geo.lat);
      setLng(geo.lng);
      setAddress(`Live GPS ${geo.label}`);
    } else if (geo.error && !address) {
      setAddress(geo.error);
    }
  }, [geo.isReady, geo.lat, geo.lng, geo.label, geo.error]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (online && drafts.length) syncDrafts();
  }, [online]);

  async function uploadDataUrl(dataUrl) {
    const { data } = await api.post('/upload', { dataUrl });
    return data.url;
  }

  async function onScanCapture(payload) {
    setLoading(true);
    try {
      const url = await uploadDataUrl(payload.photoDataUrl);
      setPhotoUrl(url);
      setCategory(payload.category);
      setConfidence(payload.confidence);
      setAiSource(payload.aiSource);
      setTitle((x) => x || `${payload.label} reported via Live Scan`);
      setDescription(
        (d) => d || `Auto-detected ${payload.label} with ${Math.round(payload.confidence * 100)}% confidence.`
      );
      setMode('form');
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed');
    } finally {
      setLoading(false);
    }
  }

  async function onCameraGeo(payload) {
    setLoading(true);
    try {
      const url = await uploadDataUrl(payload.photoDataUrl);
      setPhotoUrl(url);
      if (payload.lat != null) {
        setLat(payload.lat);
        setLng(payload.lng);
        setAddress(payload.address);
      }
      setMode('form');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function onArConfirm(payload) {
    setLoading(true);
    try {
      const url = await uploadDataUrl(payload.photoDataUrl);
      setPhotoUrl(url);
      setDescription((d) => `${d}\n[AR pin at ${payload.pin.x.toFixed(0)}%, ${payload.pin.y.toFixed(0)}%]`.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function onVoice(result) {
    setTitle(result.title || title);
    setDescription(result.description || description);
    setCategory(result.category || category);
    setAiSource('voice');
    setConfidence(0.6);
  }

  function runAiDraft() {
    const result = aiChatTurn({
      message: aiText,
      history: [{ role: 'user', text: aiText }],
      lang,
      geo: { lat: geo.lat ?? lat, lng: geo.lng ?? lng },
    });
    setAiReply(result.reply);
    if (result.draft) {
      setTitle(result.draft.title);
      setDescription(result.draft.description);
      setCategory(result.draft.category);
      setConfidence(result.draft.confidence);
      setAiSource('civicassist-autofile');
    }
  }

  async function autoFileNow() {
    let nextTitle = title;
    let nextDesc = description;
    let nextCat = category;
    let nextConf = confidence;
    let nextSource = aiSource || 'civicassist-autofile';

    if ((!nextTitle || !nextDesc) && aiText.trim()) {
      const result = aiChatTurn({
        message: aiText,
        history: [{ role: 'user', text: aiText }],
        lang,
        geo: { lat: geo.lat ?? lat, lng: geo.lng ?? lng },
      });
      setAiReply(result.reply);
      if (result.draft) {
        nextTitle = result.draft.title;
        nextDesc = result.draft.description;
        nextCat = result.draft.category;
        nextConf = result.draft.confidence;
        setTitle(nextTitle);
        setDescription(nextDesc);
        setCategory(nextCat);
        setConfidence(nextConf);
        setAiSource(nextSource);
      }
    }

    if (!nextTitle || !nextDesc) {
      setError('Describe the issue first');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const submitLat = lat ?? geo.lat;
      const submitLng = lng ?? geo.lng;
      if (submitLat == null || submitLng == null) {
        setError('GPS not locked yet — tap Retry on the location panel, then file again');
        geo.refresh();
        setLoading(false);
        return;
      }
      const { data } = await api.post('/complaints', {
        title: nextTitle,
        description: nextDesc,
        category: nextCat,
        lat: submitLat,
        lng: submitLng,
        address: address || geo.label,
        photo_url: photoUrl || undefined,
        ai_category: nextCat,
        ai_confidence: nextConf || undefined,
        ai_source: nextSource,
        force_create: true,
      });
      if (data.gamification) refreshUser({ civic_score: data.gamification.score, badges: data.gamification.badges });
      navigate('/my-complaints');
    } catch (err) {
      setError(err.response?.data?.error || 'Auto-file failed');
    } finally {
      setLoading(false);
    }
  }

  async function submit(force = false) {
    setError('');
    setDuplicate(null);

    const payload = {
      title,
      description,
      category,
      lat: lat ?? geo.lat,
      lng: lng ?? geo.lng,
      address: address || geo.label,
      photo_url: photoUrl,
      ai_category: category,
      ai_confidence: confidence || undefined,
      ai_source: aiSource || undefined,
      force_create: force,
    };

    if (payload.lat == null || payload.lng == null) {
      setError('GPS not locked — allow location and tap Retry');
      geo.refresh();
      return;
    }

    if (!online) {
      const next = saveDraft(payload);
      setDrafts(next);
      alert('Saved offline. Will sync when back online.');
      return;
    }

    setLoading(true);
    try {
      if (photoUrl?.startsWith('data:')) {
        payload.photo_url = await uploadDataUrl(photoUrl);
        setPhotoUrl(payload.photo_url);
      }
      const { data } = await api.post('/complaints', payload);
      if (data.gamification) refreshUser({ civic_score: data.gamification.score, badges: data.gamification.badges });
      navigate('/my-complaints');
    } catch (err) {
      if (err.response?.status === 409) setDuplicate(err.response.data.duplicate);
      else setError(err.response?.data?.error || 'Submit failed');
    } finally {
      setLoading(false);
    }
  }

  async function upvoteDuplicate() {
    if (!duplicate?.id) return;
    await api.post(`/complaints/${duplicate.id}/upvote`);
    navigate('/my-complaints');
  }

  async function syncDrafts() {
    for (const d of loadDrafts()) {
      try {
        await api.post('/complaints', { ...d, force_create: true });
        clearDraft(d.id);
      } catch {
        /* keep */
      }
    }
    setDrafts(loadDrafts());
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-forest dark:text-leaf">{t('report')}</h1>
          <p className="text-sm text-ink/60 dark:text-white/60">
            {t('autoAi')} · {t('manualForm')} · {t('liveCamera')}
          </p>
        </div>
        {!online && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-1 text-xs font-semibold text-amber-warn">
            <WifiOff size={12} /> Offline
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => {
          const Icon = m.icon;
          const label = m.key ? t(m.key) : m.label;
          return (
            <Button key={m.id} size="sm" variant={mode === m.id ? 'default' : 'secondary'} onClick={() => setMode(m.id)}>
              <Icon size={14} /> {label}
            </Button>
          );
        })}
      </div>

      <LocationStatus geo={geo} />

      <AnimatePresence mode="wait">
        {mode === 'ai' && (
          <motion.div key="ai" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            <p className="text-sm text-ink/65 dark:text-white/65">
              Describe the problem in any language. AI categorizes and can file automatically with your live GPS.
            </p>
            <Textarea value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder={t('chatPlaceholder')} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={runAiDraft} disabled={!aiText.trim()}>
                Analyze with AI
              </Button>
              <Button type="button" variant="secondary" onClick={autoFileNow} disabled={loading || (!title && !aiText)}>
                {loading ? t('filing') : t('yesFile')}
              </Button>
            </div>
            {aiReply && <p className="rounded-xl bg-leaf/10 px-3 py-2 text-sm">{aiReply}</p>}
            {(title || description) && (
              <div className="rounded-2xl border border-forest/10 p-3 text-sm dark:border-white/10">
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-ink/60 dark:text-white/60">{description}</p>
                <p className="mt-2 text-xs capitalize text-moss">
                  {category} · {Math.round(confidence * 100)}%
                </p>
              </div>
            )}
          </motion.div>
        )}

        {mode === 'camera' && (
          <motion.div key="camera" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <LiveCameraGeo onCapture={onCameraGeo} />
          </motion.div>
        )}

        {mode === 'scan' && (
          <motion.div key="scan" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <LiveScan onCapture={onScanCapture} />
          </motion.div>
        )}

        {mode === 'form' && (
          <motion.div key="form" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <VoiceComplaint onResult={onVoice} />

            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Pothole on MG Road" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="What happened?" />
            </div>

            <div className="space-y-1.5">
              <Label>
                Category{' '}
                {confidence > 0 && <span className="text-xs font-normal text-moss">(AI {Math.round(confidence * 100)}%)</span>}
              </Label>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCategory(c.value)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                      category === c.value ? 'bg-forest text-white border-forest' : 'border-forest/15 dark:border-white/20'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {confidence > 0 && <Progress value={confidence * 100} className="mt-2" />}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-forest/20 p-4 text-sm hover:bg-forest/5 dark:border-white/20">
                <Upload size={18} />
                Upload photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const fd = new FormData();
                    fd.append('photo', file);
                    setLoading(true);
                    try {
                      const { data } = await api.post('/upload', fd);
                      setPhotoUrl(data.url);
                    } catch (err) {
                      setError(err.response?.data?.error || 'Upload failed');
                    } finally {
                      setLoading(false);
                    }
                  }}
                />
              </label>
              <ArPinDrop onConfirm={onArConfirm} />
            </div>

            {photoUrl && <img src={photoUrl} alt="Evidence" className="max-h-56 w-full rounded-2xl object-cover" />}

            {duplicate && (
              <div className="space-y-2 rounded-2xl border border-amber-warn/30 bg-amber-warn/10 p-4">
                <p className="text-sm font-semibold">Similar issue nearby: {duplicate.title}</p>
                <div className="flex gap-2">
                  <Button type="button" onClick={upvoteDuplicate}>
                    +1 this issue
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => submit(true)}>
                    File anyway
                  </Button>
                </div>
              </div>
            )}

            {error && <p className="text-sm text-coral">{error}</p>}

            <Button className="w-full" disabled={loading || !title || !description} onClick={() => submit(false)}>
              {loading ? 'Submitting…' : online ? 'Submit complaint' : 'Save offline draft'}
            </Button>

            {drafts.length > 0 && (
              <p className="text-center text-xs text-ink/50">{drafts.length} offline draft(s) pending sync</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {mode !== 'form' && photoUrl && (
        <Button className="w-full" variant="secondary" onClick={() => setMode('form')}>
          Continue to manual review / submit
        </Button>
      )}
      {error && mode !== 'form' && <p className="text-sm text-coral">{error}</p>}
    </div>
  );
}
