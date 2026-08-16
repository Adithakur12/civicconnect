import { useEffect, useRef, useState } from 'react';
import { Camera, ScanLine, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { mapDetectionToCivic, CATEGORY_OPTIONS } from '@/lib/civicDetect';
import { cn } from '@/lib/utils';

/**
 * Live Scan — COCO-SSD in-browser detection.
 * Trade-off: COCO has no native "pothole" class; we map litter/lights/road context
 * and let the citizen override. Optional Teachable Machine URL can be plugged later.
 */
export default function LiveScan({ onCapture, className }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const modelRef = useRef(null);
  const rafRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const [guess, setGuess] = useState(null);
  const [overrideCategory, setOverrideCategory] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    return () => stop();
  }, []);

  async function start() {
    setError('');
    setLoadingModel(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      if (!modelRef.current) {
        // Dynamic import keeps TF.js out of the main bundle until Live Scan opens
        await import('@tensorflow/tfjs');
        const cocoSsd = await import('@tensorflow-models/coco-ssd');
        modelRef.current = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      }
      setReady(true);
      setRunning(true);
      setLoadingModel(false);
      loop();
    } catch (err) {
      setLoadingModel(false);
      setError(err.message || 'Camera / model failed to start');
    }
  }

  function stop() {
    setRunning(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const stream = videoRef.current?.srcObject;
    stream?.getTracks?.().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  async function loop() {
    if (!videoRef.current || !canvasRef.current || !modelRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState >= 2) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const preds = await modelRef.current.detect(video);
      const civic = mapDetectionToCivic(preds);

      ctx.lineWidth = 3;
      ctx.font = '16px DM Sans, sans-serif';
      preds.forEach((p) => {
        const [x, y, w, h] = p.bbox;
        const mapped = mapDetectionToCivic([p]);
        ctx.strokeStyle = mapped ? '#3FAE7E' : 'rgba(255,255,255,0.35)';
        ctx.strokeRect(x, y, w, h);
        if (mapped) {
          ctx.fillStyle = '#0B3D2E';
          const tag = `${mapped.label} ${Math.round(mapped.confidence * 100)}%`;
          const tw = ctx.measureText(tag).width + 10;
          ctx.fillRect(x, Math.max(0, y - 24), tw, 24);
          ctx.fillStyle = '#fff';
          ctx.fillText(tag, x + 5, Math.max(16, y - 6));
        }
      });

      if (civic) {
        setGuess(civic);
        if (!overrideCategory) setOverrideCategory(civic.category);
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  function capture() {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.85);
    const category = overrideCategory || guess?.category || 'other';
    onCapture?.({
      photoDataUrl: dataUrl,
      category,
      confidence: guess?.confidence || 0.4,
      aiSource: 'coco-ssd',
      label: guess?.label || category,
    });
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="relative overflow-hidden rounded-2xl bg-ink aspect-[4/3]">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover opacity-0" playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-forest to-moss text-white p-6 text-center">
            <ScanLine size={40} className="opacity-90" />
            <p className="font-display text-2xl">Live Scan</p>
            <p className="max-w-xs text-sm text-white/80">
              Point at potholes, garbage, or streetlights. AI draws boxes and pre-fills your report.
            </p>
            <Button onClick={start} disabled={loadingModel} className="bg-white text-forest hover:bg-sand">
              <Camera size={16} /> {loadingModel ? 'Loading model…' : 'Open camera'}
            </Button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-coral">{error}</p>}

      {running && (
        <div className="space-y-3 rounded-2xl border border-forest/10 bg-white/70 p-4 dark:bg-white/5 dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-moss" />
              <span className="text-sm font-semibold">AI guess</span>
              {guess && <Badge tone="success">{guess.label}</Badge>}
            </div>
            <span className="text-xs text-ink/50 dark:text-white/50">
              {Math.round((guess?.confidence || 0) * 100)}% confidence
            </span>
          </div>
          <Progress value={(guess?.confidence || 0) * 100} />
          <div>
            <p className="mb-1.5 text-xs font-medium text-ink/60 dark:text-white/60">Override category</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setOverrideCategory(c.value)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold border',
                    overrideCategory === c.value
                      ? 'bg-forest text-white border-forest'
                      : 'border-forest/15 text-forest dark:text-sand dark:border-white/20'
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={capture} className="flex-1" disabled={!ready}>
              Use this frame
            </Button>
            <Button variant="secondary" onClick={stop}>
              Stop
            </Button>
          </div>
          <p className="text-[11px] text-ink/45 dark:text-white/40">
            Uses TensorFlow.js COCO-SSD on-device (free). Train a custom pothole model at teachablemachine.withgoogle.com and we can swap the URL in.
          </p>
        </div>
      )}
    </div>
  );
}
