"use client";

/**
 * Siguiente título, en dos tiempos:
 * - `UpNextCard`: aviso pequeño en la esquina mientras la obra acaba (créditos). No corta nada ni cuenta atrás.
 * - `EndScreen`: al terminar el vídeo, la siguiente obra a pantalla casi completa con una cuenta atrás corta que
 *   se puede parar. También deja volver a verla o valorarla.
 */
import { PosterArt } from "@/components/ui/poster-art";
import type { MediaItem } from "@/types/catalog";
import { GLASS } from "./glass";
import { IconClose, IconPlay, IconReset } from "./player-icons";

function Thumb({ item, className }: { item: MediaItem; className: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <PosterArt fill style={item.style} title="" kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
    </div>
  );
}

export function UpNextCard({ visible, raised, next, onPlay, onDismiss }: {
  visible: boolean;
  raised: boolean;
  next: MediaItem;
  onPlay: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className={`${GLASS} absolute right-[max(1rem,env(safe-area-inset-right))] flex w-[min(22rem,calc(100%-2rem))] items-center gap-3 rounded-[18px] p-2 pr-1
        transition-[opacity,transform,bottom] duration-300 ease-out`}
      style={{
        zIndex: 11,
        bottom: raised ? "calc(8.25rem + env(safe-area-inset-bottom))" : "calc(1.25rem + env(safe-area-inset-bottom))",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(12px)",
        pointerEvents: visible ? "auto" : "none",
      }}
      aria-hidden={!visible}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button type="button" onClick={onPlay} tabIndex={visible ? 0 : -1} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative shrink-0">
          <Thumb item={next} className="h-[54px] w-24 rounded-[10px]" />
          <span className="absolute inset-0 flex items-center justify-center rounded-[10px] bg-black/30 text-white opacity-90 transition-opacity group-hover:opacity-100">
            <IconPlay size={20} />
          </span>
        </span>
        <span className="min-w-0">
          <span className="block text-[0.75rem] text-white/55">A continuación</span>
          <span className="block truncate text-[0.9375rem] font-semibold text-white group-hover:text-[#2fd884]">{next.title}</span>
        </span>
      </button>
      <button type="button" onClick={onDismiss} tabIndex={visible ? 0 : -1} aria-label="Seguir viendo los créditos"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
        <IconClose size={18} />
      </button>
    </div>
  );
}

const RING = 2 * Math.PI * 30;

export function EndScreen({ next, secs, total, running, onPlay, onStop, onReplay, onRate, onClose }: {
  next: MediaItem;
  secs: number;
  total: number;
  running: boolean;
  onPlay: () => void;
  onStop: () => void;
  onReplay: () => void;
  onRate: () => void;
  onClose: () => void;
}) {
  const progress = total > 0 ? 1 - secs / total : 1;
  return (
    <div
      className="absolute inset-0 flex items-center justify-center overflow-y-auto px-6 py-[max(1.5rem,env(safe-area-inset-top))]"
      style={{ zIndex: 16, background: "rgba(4,4,6,0.88)", backdropFilter: "blur(18px)", animation: "fadeUp 0.35s ease both" }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-label={`A continuación: ${next.title}`}
    >
      <button type="button" onClick={onClose} aria-label="Cerrar"
        className={`${GLASS} absolute left-[max(1rem,env(safe-area-inset-left))] top-[max(0.875rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full text-white/90`}>
        <IconClose size={20} />
      </button>

      <div className="flex w-full max-w-[56rem] items-center gap-10 max-md:flex-col max-md:gap-6">
        <button type="button" onClick={onPlay} aria-label={`Reproducir ${next.title}`}
          className="group relative w-full max-w-[30rem] shrink-0 overflow-hidden rounded-[20px] shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
          <Thumb item={next} className="aspect-video w-full" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/10">
            <span className="relative flex h-[76px] w-[76px] items-center justify-center">
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 76 76" aria-hidden="true">
                <circle cx="38" cy="38" r="30" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                {running && (
                  <circle cx="38" cy="38" r="30" fill="none" stroke="#2fd884" strokeWidth="3" strokeLinecap="round"
                    strokeDasharray={RING} strokeDashoffset={RING * (1 - progress)} style={{ transition: "stroke-dashoffset 1s linear" }} />
                )}
              </svg>
              <IconPlay size={30} className="relative translate-x-[2px] text-white" />
            </span>
          </span>
        </button>

        <div className="min-w-0 max-md:w-full max-md:max-w-[30rem]">
          <p className="text-[0.875rem] text-white/55" aria-live="polite">
            {running ? `Empieza en ${secs} s` : "A continuación"}
          </p>
          <h2 className="mt-2 text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] leading-[1.08] font-semibold text-white line-clamp-2" style={{ fontFamily: "var(--font-heading)" }}>
            {next.title}
          </h2>
          {next.synopsis && <p className="mt-4 line-clamp-3 text-[0.9375rem] leading-[1.7] text-white/70">{next.synopsis}</p>}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button type="button" onClick={onPlay}
              className="flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[0.9375rem] font-semibold text-black transition-transform active:scale-[0.97]">
              <IconPlay size={18} /> Ver ahora
            </button>
            {running && (
              <button type="button" onClick={onStop}
                className="min-h-12 rounded-full px-5 text-[0.9375rem] font-medium text-white/75 hover:bg-white/10 hover:text-white">
                Esperar
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.875rem] text-white/55">
            <button type="button" onClick={onReplay} className="flex min-h-11 items-center gap-2 hover:text-white"><IconReset size={16} /> Volver a ver</button>
            <button type="button" onClick={onRate} className="min-h-11 hover:text-white">Valorar esta obra</button>
          </div>
        </div>
      </div>
    </div>
  );
}
