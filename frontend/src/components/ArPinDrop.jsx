import { useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Simple AR-style pin: live camera + draggable overlay marker */
export default function ArPinDrop({ onConfirm }) {
  const videoRef = useRef(null);
  const boxRef = useRef(null);
  const [active, setActive] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 55 });
  const dragging = useRef(false);

  useEffect(() => () => stop(), []);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    videoRef.current.srcObject = stream;
    await videoRef.current.play();
    setActive(true);
  }

  function stop() {
    videoRef.current?.srcObject?.getTracks?.().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }

  function onPointerDown(e) {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragging.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPos({ x: Math.min(95, Math.max(5, x)), y: Math.min(95, Math.max(5, y)) });
  }
  function onPointerUp() {
    dragging.current = false;
  }

  function confirm() {
    const canvas = document.createElement('canvas');
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    // draw pin
    const px = (pos.x / 100) * canvas.width;
    const py = (pos.y / 100) * canvas.height;
    ctx.fillStyle = '#E85D4C';
    ctx.beginPath();
    ctx.arc(px, py - 18, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py - 6);
    ctx.lineTo(px, py + 8);
    ctx.stroke();

    onConfirm?.({
      photoDataUrl: canvas.toDataURL('image/jpeg', 0.85),
      pin: pos,
    });
    stop();
  }

  if (!active) {
    return (
      <Button type="button" variant="secondary" onClick={start} className="w-full">
        <Crosshair size={16} /> AR pin drop
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={boxRef}
        className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-black touch-none"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        <div
          className="absolute -translate-x-1/2 -translate-y-full cursor-grab active:cursor-grabbing"
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          onPointerDown={onPointerDown}
        >
          <div className="flex flex-col items-center">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-coral text-white shadow-lg ring-2 ring-white">
              <Crosshair size={14} />
            </div>
            <div className="h-4 w-0.5 bg-white" />
          </div>
        </div>
        <p className="absolute bottom-3 left-3 right-3 rounded-lg bg-black/50 px-3 py-2 text-center text-xs text-white">
          Drag the pin to the exact spot, then confirm
        </p>
      </div>
      <div className="flex gap-2">
        <Button type="button" className="flex-1" onClick={confirm}>
          Confirm pin
        </Button>
        <Button type="button" variant="secondary" onClick={stop}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
