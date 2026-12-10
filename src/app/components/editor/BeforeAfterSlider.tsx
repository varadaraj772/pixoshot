'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeBlob: Blob | null;
  afterBlob: Blob | null;
  beforeLabel?: string;
  afterLabel?: string;
}

const BeforeAfterSlider = ({
  beforeBlob,
  afterBlob,
  beforeLabel = 'Original',
  afterLabel = 'Edited',
}: BeforeAfterSliderProps) => {
  const [percent, setPercent] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const beforeUrl = useMemo(() => (beforeBlob ? URL.createObjectURL(beforeBlob) : ''), [beforeBlob]);
  const afterUrl = useMemo(() => (afterBlob ? URL.createObjectURL(afterBlob) : ''), [afterBlob]);

  useEffect(() => {
    return () => {
      if (beforeUrl) URL.revokeObjectURL(beforeUrl);
    };
  }, [beforeUrl]);

  useEffect(() => {
    return () => {
      if (afterUrl) URL.revokeObjectURL(afterUrl);
    };
  }, [afterUrl]);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(0, Math.min(100, Math.round(next))));
  };

  if (!beforeUrl || !afterUrl) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="relative aspect-square w-full max-w-xl select-none overflow-hidden rounded-xl border border-zinc-200 bg-white touch-none"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
      >
        <img
          src={afterUrl}
          alt={afterLabel}
          className="h-full w-full object-contain"
          draggable={false}
        />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-contain"
            draggable={false}
          />
        </div>

        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-zinc-900 shadow"
          style={{ left: `${percent}%` }}
        >
          <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-900 shadow">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        <span className="pointer-events-none absolute left-3 top-3 rounded bg-zinc-900/80 px-2 py-0.5 text-[11px] font-medium text-white">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-3 top-3 rounded bg-zinc-900/80 px-2 py-0.5 text-[11px] font-medium text-white">
          {afterLabel}
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        onChange={(e) => setPercent(Number(e.target.value))}
        aria-label="Before and after comparison slider"
        className="w-full max-w-xl accent-zinc-900"
      />
    </div>
  );
};

export default BeforeAfterSlider;
