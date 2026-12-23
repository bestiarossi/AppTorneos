import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Crop, Loader2, Move, X, ZoomIn, ZoomOut } from 'lucide-react';
import { compressCroppedImage } from '../utils/avatarUpload';

/**
 * Modal interactivo de recorte (arrastrar + zoom) con compresión automática a WebP.
 * Soporta recorte circular (avatares 1:1) y panorámico (portadas de torneo).
 */
export default function ImageCropperModal({
  isOpen,
  file,
  aspect = 1,
  shape = 'rect', // 'rect' | 'circle'
  title = 'Ajustar imagen',
  outputWidth = 960,
  onCancel,
  onConfirm,
}) {
  const [imageUrl, setImageUrl] = useState(null);
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const imgRef = useRef(null);
  const frameRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [frameSize, setFrameSize] = useState({ w: 280, h: 280 });

  useEffect(() => {
    if (!isOpen || !file) {
      setImageUrl(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError('');
    setProcessing(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, file]);

  useEffect(() => {
    if (!isOpen) return;
    function measure() {
      if (!frameRef.current) return;
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    }
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [isOpen, aspect]);

  // Dimensiones base para que la imagen cubra completamente el recuadro en zoom = 1
  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h)
      : 1;

  const displayW = naturalSize.w * baseScale * zoom;
  const displayH = naturalSize.h * baseScale * zoom;

  const maxOffsetX = Math.max(0, (displayW - frameSize.w) / 2);
  const maxOffsetY = Math.max(0, (displayH - frameSize.h) / 2);

  function clampOffset(nextX, nextY, nextZoom = zoom) {
    const dw = naturalSize.w * baseScale * nextZoom;
    const dh = naturalSize.h * baseScale * nextZoom;
    const mx = Math.max(0, (dw - frameSize.w) / 2);
    const my = Math.max(0, (dh - frameSize.h) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, nextX)),
      y: Math.max(-my, Math.min(my, nextY)),
    };
  }

  function handleZoomChange(nextZoom) {
    const clampedZ = Math.max(1, Math.min(3, nextZoom));
    setZoom(clampedZ);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZ));
  }

  function handlePointerDown(e) {
    if (processing) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(e) {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  }

  function handlePointerUp(e) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }

  async function handleConfirmCrop() {
    if (!imgRef.current || !naturalSize.w || !naturalSize.h) return;
    setProcessing(true);
    setError('');

    try {
      const effectiveScale = baseScale * zoom;
      // Coordenadas del centro del recuadro en el espacio de la imagen original
      const visibleW = frameSize.w / effectiveScale;
      const visibleH = frameSize.h / effectiveScale;
      const centerX = naturalSize.w / 2 - offset.x / effectiveScale;
      const centerY = naturalSize.h / 2 - offset.y / effectiveScale;

      const sx = Math.max(0, Math.min(naturalSize.w - visibleW, centerX - visibleW / 2));
      const sy = Math.max(0, Math.min(naturalSize.h - visibleH, centerY - visibleH / 2));

      const targetW = Math.min(outputWidth, Math.round(visibleW));
      const targetH = Math.max(1, Math.round(targetW / aspect));

      const result = await compressCroppedImage(imgRef.current, {
        sx,
        sy,
        sw: visibleW,
        sh: visibleH,
        targetW,
        targetH,
        quality: aspect === 1 ? 0.82 : 0.8,
      });

      const croppedFile = new File([result.blob], `cropped.${result.ext}`, {
        type: result.contentType,
      });

      onConfirm?.({
        ...result,
        file: croppedFile,
      });
    } catch (err) {
      setError(err?.message || 'No se pudo recortar la imagen.');
    } finally {
      setProcessing(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && imageUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !processing) onCancel?.();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="glass-card w-full max-w-md overflow-hidden rounded-3xl p-4 shadow-2xl sm:p-5"
          >
            {/* Header */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:bg-[#C85A38]/15 classic:text-[#C85A38]">
                  <Crop className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase dark:text-white classic:text-[#132E25]">
                    {title}
                  </h3>
                  <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Move className="h-3 w-3" />
                    <span>Arrastrá y hacé zoom para encuadrar</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={processing}
                onClick={onCancel}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                aria-label="Cancelar recorte"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Área interactiva de recorte */}
            <div className="relative flex items-center justify-center overflow-hidden rounded-2xl bg-slate-950 p-4 select-none">
              <div
                ref={frameRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  aspectRatio: String(aspect),
                  width: shape === 'circle' ? 'min(260px, 72vw)' : '100%',
                  touchAction: 'none',
                }}
                className={`relative cursor-grab overflow-hidden border-2 border-white/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] active:cursor-grabbing ${
                  shape === 'circle' ? 'rounded-full' : 'rounded-xl'
                }`}
              >
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="Vista previa recorte"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({
                      w: img.naturalWidth || img.width,
                      h: img.naturalHeight || img.height,
                    });
                    if (frameRef.current) {
                      const rect = frameRef.current.getBoundingClientRect();
                      setFrameSize({ w: rect.width, h: rect.height });
                    }
                  }}
                  style={{
                    width: displayW || '100%',
                    height: displayH || '100%',
                    maxWidth: 'none',
                    maxHeight: 'none',
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  }}
                  className="pointer-events-none select-none"
                />

                {/* Grilla guía de tercios (para portadas) */}
                {shape === 'rect' && (
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/20" />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Controles de zoom */}
            <div className="mt-3.5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.2)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                aria-label="Alejar"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-emerald-600 dark:accent-[#CCFF00] classic:accent-[#C85A38]"
                aria-label="Nivel de zoom"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.2)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                aria-label="Acercar"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
                {error}
              </p>
            )}

            {/* Botones de acción */}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={processing}
                onClick={onCancel}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              >
                Cancelar
              </button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                disabled={processing || !naturalSize.w}
                onClick={handleConfirmCrop}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-md hover:bg-emerald-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 stroke-[2.5]" />
                )}
                <span>{processing ? 'Comprimiendo...' : 'Usar recorte'}</span>
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
