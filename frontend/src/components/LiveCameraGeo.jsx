import { useEffect, useRef, useState } from 'react';
import { MapPin, Satellite, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import LocationStatus from '@/components/LocationStatus';

/** Live camera preview with continuous GPS readout overlaid on frames */
export default function LiveCameraGeo({ onCapture }) {
  const { t } = useLanguage();
  const videoRef = useRef(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const geo = useGeolocation({ enabled: active, watch: true });

  useEffect(() => () => stopTracks(), []);

  function stopTracks() {
    videoRef.current?.srcObject?.getTracks?.().forEach((tr) => tr.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  async function start() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setActive(true);
    } catch (err) {
      setError(err.message || 'Camera permission denied');
    }
  }

  function stop() {
    stopTracks();
    setActive(false);
  }

  function capture() {
    if (!videoRef.current) return;
    if (!geo.isReady) {
      setError('Wait for GPS lock (or tap Retry on location panel), then capture again');
      geo.refresh();
      return;
    }
    setBusy(true);
    setError('');
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(12,45,72,0.82)';
    ctx.fillRect(0, canvas.height - 64, canvas.width, 64);
    ctx.fillStyle = '#2DD4BF';
    ctx.font = 'bold 16px DM Sans, sans-serif';
    ctx.fillText('CivicConnect · Live GPS', 16, canvas.height - 38);
    ctx.fillStyle = '#fff';
    ctx.font = '18px DM Sans, sans-serif';
    ctx.fillText(geo.label, 16, canvas.height - 14);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    onCapture?.({
      photoDataUrl: dataUrl,
      lat: geo.lat,
      lng: geo.lng,
      accuracy: geo.accuracy,
      address: `Live GPS ${geo.label}`,
    });
    setBusy(false);
  }

  if (!active) {
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={start}>
        <Camera size={16} /> {t('liveCamera')}
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <LocationStatus geo={geo} compact />
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-black ring-2 ring-leaf/30 sm:aspect-video">
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
          <div className="rounded-xl bg-black/60 px-3 py-2 text-xs text-white backdrop-blur">
            <p className="flex items-center gap-1 font-semibold">
              <Satellite size={12} className="text-leaf" /> {t('liveGeo')}
            </p>
            {geo.isReady ? (
              <p className="mt-0.5 font-mono">
                {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}
                <span className="ml-1 opacity-70">±{Math.round(geo.accuracy || 0)}m · {geo.quality}</span>
              </p>
            ) : (
              <p className="opacity-70">{geo.error || t('capturing')}</p>
            )}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-coral px-2 py-1 text-[10px] font-bold uppercase text-white shadow-lg">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Live
          </span>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex gap-2">
          <Button type="button" className="flex-1" disabled={busy} onClick={capture}>
            <MapPin size={14} /> {busy ? t('capturing') : t('useFrame')}
          </Button>
          <Button type="button" variant="secondary" onClick={stop}>
            {t('cancel')}
          </Button>
        </div>
      </div>
      {error && <p className="text-sm text-coral">{error}</p>}
    </div>
  );
}
