import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export default function BeforeAfterSlider({ before, after, className }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);

  if (!before || !after) return null;

  function move(clientX) {
    const rect = ref.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(98, Math.max(2, x)));
  }

  return (
    <div
      ref={ref}
      className={cn('relative aspect-video w-full overflow-hidden rounded-2xl select-none touch-none', className)}
      onPointerMove={(e) => e.buttons === 1 && move(e.clientX)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
    >
      <img src={after} alt="After" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
        <img
          src={before}
          alt="Before"
          className="absolute inset-0 h-full max-w-none object-cover"
          style={{ width: ref.current ? `${ref.current.offsetWidth}px` : '100%' }}
        />
      </div>
      <div className="absolute inset-y-0 w-1 bg-white shadow" style={{ left: `${pos}%` }}>
        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-bold text-forest shadow">
          ⇄
        </div>
      </div>
      <span className="absolute left-3 top-3 rounded bg-black/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
        Before
      </span>
      <span className="absolute right-3 top-3 rounded bg-black/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
        After
      </span>
    </div>
  );
}
