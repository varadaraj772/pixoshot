'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eraser,
  Paintbrush,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { MaskMode } from '../../../types/sessions';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  tool: 'brush' | 'eraser';
  size: number;
  color: string;
  points: Point[];
}

export interface MaskCanvasEditorProps {
  imageBlob: Blob;
  imageName?: string;
  mode: MaskMode;
  maxMaskPixels?: number | null;
  onMaskChange: (blob: Blob | null, hasSelection: boolean) => void;
  disabled?: boolean;
}

const DEFAULT_MAX_PIXELS = 4_200_000;
const ANNOTATION_COLORS = [
  { label: 'Red', value: '#ef4444' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Green', value: '#22c55e' },
  { label: 'Amber', value: '#eab308' },
];

function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  overrideColor?: string
): void {
  if (stroke.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = stroke.size;
  ctx.strokeStyle = overrideColor ?? stroke.color;
  ctx.fillStyle = overrideColor ?? stroke.color;

  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    if (pt) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.beginPath();
  const first = stroke.points[0];
  if (first) {
    ctx.moveTo(first.x, first.y);
  }
  for (let i = 1; i < stroke.points.length; i += 1) {
    const pt = stroke.points[i];
    if (pt) {
      ctx.lineTo(pt.x, pt.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

const MaskCanvasEditor = ({
  imageBlob,
  imageName = 'image.png',
  mode,
  maxMaskPixels = DEFAULT_MAX_PIXELS,
  onMaskChange,
  disabled = false,
}: MaskCanvasEditorProps) => {
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 512,
    height: 512,
  });
  const [hasTransparency, setHasTransparency] = useState(false);
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = useState<number>(32);
  const [annotationColor, setAnnotationColor] = useState<string>('#ef4444');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  // Object URL is derived from the blob, so switching images does not need a state effect.
  const imageUrl = useMemo(() => URL.createObjectURL(imageBlob), [imageBlob]);
  useEffect(() => () => URL.revokeObjectURL(imageUrl), [imageUrl]);

  // Reset drawing state during render when the source image changes.
  const [previousBlob, setPreviousBlob] = useState(imageBlob);
  if (previousBlob !== imageBlob) {
    setPreviousBlob(imageBlob);
    setStrokes([]);
    setRedoStack([]);
    setHasTransparency(false);
  }

  useEffect(() => {
    onMaskChange(null, false);
  }, [imageBlob, onMaskChange]);

  const hasSelection = useMemo(
    () => strokes.some((s) => s.tool === 'brush' && s.points.length > 0),
    [strokes]
  );

  const exceedsPixelLimit = useMemo(() => {
    if (mode !== 'binary') return false;
    const limit = maxMaskPixels ?? DEFAULT_MAX_PIXELS;
    return dimensions.width * dimensions.height > limit;
  }, [dimensions.height, dimensions.width, maxMaskPixels, mode]);

  const redrawOverlay = useCallback(
    (strokeList: Stroke[]) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const stroke of strokeList) {
        if (mode === 'binary') {
          if (stroke.tool === 'eraser') {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            drawStrokePath(ctx, stroke, '#000000');
            ctx.restore();
          } else {
            drawStrokePath(ctx, stroke, 'rgba(239, 68, 68, 0.55)');
          }
        } else if (stroke.tool === 'eraser') {
          ctx.save();
          ctx.globalCompositeOperation = 'destination-out';
          drawStrokePath(ctx, stroke, '#000000');
          ctx.restore();
        } else {
          drawStrokePath(ctx, stroke, stroke.color);
        }
      }
    },
    [mode]
  );

  const exportMaskPngBlob = useCallback(
    async (strokeList: Stroke[]): Promise<Blob | null> => {
      const anyBrush = strokeList.some((s) => s.tool === 'brush' && s.points.length > 0);
      if (!anyBrush) return null;

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = dimensions.width;
      exportCanvas.height = dimensions.height;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) return null;

      if (mode === 'binary') {
        // Strict black (#000000) preserve, white (#FFFFFF) edit.
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        for (const stroke of strokeList) {
          drawStrokePath(
            ctx,
            stroke,
            stroke.tool === 'brush' ? '#FFFFFF' : '#000000'
          );
        }
      } else {
        // Visual annotation: composite strokes onto a copy of the base image without mutating the original.
        if (imgRef.current) {
          ctx.drawImage(imgRef.current, 0, 0, exportCanvas.width, exportCanvas.height);
        }
        for (const stroke of strokeList) {
          if (stroke.tool === 'brush') {
            drawStrokePath(ctx, stroke, stroke.color);
          }
        }
      }

      return canvasToPngBlob(exportCanvas);
    },
    [dimensions.height, dimensions.width, mode]
  );

  useEffect(() => {
    redrawOverlay(strokes);
    let cancelled = false;
    void exportMaskPngBlob(strokes).then((blob) => {
      if (!cancelled) {
        onMaskChange(blob, hasSelection);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [exportMaskPngBlob, hasSelection, onMaskChange, redrawOverlay, strokes]);

  const handleImageLoad = () => {
    const img = imgRef.current;
    if (!img) return;
    const w = img.naturalWidth || 512;
    const h = img.naturalHeight || 512;
    setDimensions({ width: w, height: h });

    // Check for alpha channel without modifying original image
    try {
      const probe = document.createElement('canvas');
      probe.width = Math.min(w, 256);
      probe.height = Math.min(h, 256);
      const ctx = probe.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, probe.width, probe.height);
        const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
        let foundAlpha = false;
        for (let i = 3; i < data.length; i += 4) {
          if ((data[i] ?? 255) < 255) {
            foundAlpha = true;
            break;
          }
        }
        setHasTransparency(foundAlpha);
      }
    } catch {
      // Ignore canvas read errors in restricted environments
    }
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = getCanvasPoint(e);
    const newStroke: Stroke = {
      tool,
      size: brushSize,
      color: mode === 'binary' ? '#FFFFFF' : annotationColor,
      points: [pt],
    };
    activeStrokeRef.current = newStroke;
    isDrawingRef.current = true;
    redrawOverlay([...strokes, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current || disabled) return;
    const pt = getCanvasPoint(e);
    activeStrokeRef.current.points.push(pt);
    redrawOverlay([...strokes, activeStrokeRef.current]);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    const last = strokes[strokes.length - 1];
    if (!last) return;
    setStrokes((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((prev) => prev.slice(0, -1));
    setStrokes((prev) => [...prev, next]);
  };

  const handleClear = () => {
    setStrokes([]);
    setRedoStack([]);
  };

  const handleDownloadLocalPng = async () => {
    const blob = await exportMaskPngBlob(strokes);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const baseName = imageName.replace(/\.[^.]+$/, '');
    link.href = url;
    link.download =
      mode === 'binary' ? `${baseName}-binary-mask.png` : `${baseName}-annotated.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('brush')}
            disabled={disabled}
            aria-pressed={tool === 'brush'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${
              tool === 'brush'
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            {mode === 'binary' ? 'Paint Mask' : 'Annotate'}
          </button>

          <button
            type="button"
            onClick={() => setTool('eraser')}
            disabled={disabled}
            aria-pressed={tool === 'eraser'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${
              tool === 'eraser'
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Eraser
          </button>

          <label className="ml-1 flex items-center gap-1.5 text-xs text-zinc-600">
            <span>Size</span>
            <input
              type="range"
              min={8}
              max={96}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              disabled={disabled}
              aria-label="Brush size"
              className="w-20 accent-zinc-900"
            />
          </label>

          {mode === 'visual_annotation' && (
            <div className="ml-1 flex items-center gap-1" aria-label="Annotation color">
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setAnnotationColor(c.value)}
                  aria-label={`Color ${c.label}`}
                  className={`h-5 w-5 rounded-full border-2 ${
                    annotationColor === c.value ? 'border-zinc-900 scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={disabled || strokes.length === 0}
            aria-label="Undo stroke"
            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={disabled || redoStack.length === 0}
            aria-label="Redo stroke"
            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled || strokes.length === 0}
            aria-label="Clear mask"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadLocalPng()}
            disabled={!hasSelection}
            aria-label="Download mask PNG"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export PNG
          </button>
        </div>
      </div>

      {mode === 'binary' && hasTransparency && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Source image contains transparent pixels. Binary mask editing requires an opaque base image; your original image is not modified.
          </span>
        </div>
      )}

      {exceedsPixelLimit && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Image is {(dimensions.width * dimensions.height).toLocaleString()} px, exceeding the{' '}
            {(maxMaskPixels ?? DEFAULT_MAX_PIXELS).toLocaleString()} px (~2K) binary mask limit.
          </span>
        </div>
      )}

      <div className="relative mx-auto max-h-96 w-fit overflow-hidden rounded-lg border border-zinc-200 bg-white">
        {imageUrl && (
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Mask editor base"
            onLoad={handleImageLoad}
            className="block max-h-96 w-auto select-none object-contain"
          />
        )}
        <canvas
          ref={overlayCanvasRef}
          width={dimensions.width}
          height={dimensions.height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label={mode === 'binary' ? 'Binary mask canvas' : 'Visual annotation canvas'}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-500">
        <span>
          {mode === 'binary'
            ? 'Binary mask: painted region = edit (#FFFFFF), unpainted = preserve (#000000).'
            : 'Visual annotation: draw highlights directly on a copy of your image.'}
        </span>
        <span>
          {dimensions.width} × {dimensions.height} px
        </span>
      </div>
    </div>
  );
};

export default MaskCanvasEditor;
