"use client";

/**
 * Lo que rodea al vídeo, con la distribución de un reproductor de móvil moderno:
 * arriba cerrar, título y salidas (PiP, AirPlay, emitir, pantalla completa); en el centro el transporte grande;
 * abajo la barra de tiempo y dos píldoras de herramientas (bloqueo, pistas, repetir · volumen, formato, más).
 */
import type { ReactNode } from "react";
import {
  IconAirplay, IconAspect, IconBack10, IconCast, IconChevronDown, IconExitFullscreen, IconForward10, IconFullscreen,
  IconLock, IconMore, IconMute, IconNext, IconPause, IconPip, IconPlay, IconPrevious, IconRepeatOne, IconSubtitles,
  IconUnlock, IconVolume, IconMoon,
} from "./player-icons";
import { GLASS, GlassButton, GlassGroup, GroupButton } from "./glass";
import { Scrubber, type ScrubberMarks } from "./scrubber";
import { formatClock, formatSpeed } from "@/lib/player/playback-tools";
import type { MediaItem } from "@/types/catalog";

const FADE = "transition-[opacity,transform] duration-300 ease-out";

function fade(visible: boolean, from: "top" | "bottom" | "none") {
  const shift = from === "top" ? "-translate-y-2" : from === "bottom" ? "translate-y-2" : "scale-95";
  return visible ? "opacity-100 translate-y-0 scale-100" : `pointer-events-none opacity-0 ${shift}`;
}

export interface TopBarProps {
  visible: boolean;
  title: string;
  speed: number;
  sleepLeft: number | null;
  sleepAtEnd: boolean;
  onClose: () => void;
  pip: { supported: boolean; active: boolean; toggle: () => void };
  airplay: { supported: boolean; open: () => void };
  cast: { supported: boolean; open: () => void };
  fullscreen: { supported: boolean; active: boolean; toggle: () => void };
  onFocus: () => void;
}

export function TopBar(p: TopBarProps) {
  return (
    <div
      className={`${FADE} ${fade(p.visible, "top")} absolute inset-x-0 top-0 flex items-start gap-3
        px-[max(1rem,env(safe-area-inset-left))] pt-[max(0.875rem,env(safe-area-inset-top))]`}
      style={{ zIndex: 10 }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onFocusCapture={p.onFocus}
    >
      <GlassButton label="Cerrar" onClick={p.onClose}><IconChevronDown size={24} /></GlassButton>

      <div className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center text-center">
        <span className="max-w-full truncate text-[0.9375rem] font-semibold text-white" style={{ textShadow: "0 1px 12px rgba(0,0,0,0.7)" }}>{p.title}</span>
        <span className="flex max-w-full items-center gap-1.5 truncate text-[0.75rem] text-white/75" style={{ textShadow: "0 1px 10px rgba(0,0,0,0.8)" }}>
          {p.speed !== 1 && <Chip>{formatSpeed(p.speed)}</Chip>}
          {(p.sleepLeft !== null || p.sleepAtEnd) && (
            <Chip><IconMoon size={11} />{p.sleepAtEnd ? "al final" : formatClock(p.sleepLeft ?? 0)}</Chip>
          )}
        </span>
      </div>

      <GlassGroup>
        {p.pip.supported && (
          <GroupButton label={p.pip.active ? "Salir de imagen en imagen" : "Imagen en imagen"} active={p.pip.active} onClick={p.pip.toggle}><IconPip size={20} /></GroupButton>
        )}
        {p.airplay.supported && <GroupButton label="AirPlay" onClick={p.airplay.open}><IconAirplay size={20} /></GroupButton>}
        {p.cast.supported && <GroupButton label="Emitir a la tele" onClick={p.cast.open}><IconCast size={20} /></GroupButton>}
        {p.fullscreen.supported && (
          <GroupButton label={p.fullscreen.active ? "Salir de pantalla completa" : "Pantalla completa"} onClick={p.fullscreen.toggle}>
            {p.fullscreen.active ? <IconExitFullscreen size={20} /> : <IconFullscreen size={20} />}
          </GroupButton>
        )}
      </GlassGroup>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#22B16B]/18 px-1.5 py-px text-[0.6875rem] font-semibold tabular-nums text-[#2fd884]">
      {children}
    </span>
  );
}

export interface TransportProps {
  visible: boolean;
  playing: boolean;
  buffering: boolean;
  hasNext: boolean;
  onBack: () => void;
  onForward: () => void;
  onRestart: () => void;
  onNext: () => void;
  onToggle: () => void;
  onFocus: () => void;
}

export function Transport(p: TransportProps) {
  return (
    <div
      className={`${FADE} ${fade(p.visible, "none")} pointer-events-none absolute inset-0 flex items-center justify-center`}
      style={{ zIndex: 9 }}
    >
      <div className="pointer-events-auto flex items-center gap-3 sm:gap-6" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onFocusCapture={p.onFocus}>
        <GlassButton label="Volver al principio" onClick={p.onRestart} size={48} className="max-[380px]:hidden"><IconPrevious size={22} /></GlassButton>
        <GlassButton label="Retroceder 10 segundos" onClick={p.onBack} size={56}><IconBack10 size={28} /></GlassButton>
        <button
          type="button"
          aria-label={p.playing ? "Pausar" : "Reproducir"}
          onClick={(e) => { e.stopPropagation(); p.onToggle(); }}
          className={`${GLASS} flex h-[78px] w-[78px] items-center justify-center rounded-full text-white transition-transform duration-150 hover:bg-[color-mix(in_srgb,var(--gma-surface)_85%,transparent)] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22B16B] ${p.buffering ? "opacity-0" : ""}`}
        >
          {p.playing ? <IconPause size={36} /> : <IconPlay size={38} className="translate-x-[2px]" />}
        </button>
        <GlassButton label="Avanzar 10 segundos" onClick={p.onForward} size={56}><IconForward10 size={28} /></GlassButton>
        <GlassButton label="Siguiente" onClick={p.onNext} size={48} disabled={!p.hasNext} className="max-[380px]:hidden"><IconNext size={22} /></GlassButton>
      </div>
    </div>
  );
}

export interface BottomBarProps {
  visible: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  showRemaining: boolean;
  onToggleRemaining: () => void;
  item: Pick<MediaItem, "style" | "kind" | "imageUrl">;
  videoSrc?: string;
  spriteVttUrl?: string;
  spriteImgUrl?: string;
  marks: ScrubberMarks;
  onSeek: (t: number) => void;
  onScrubbing: (active: boolean) => void;
  onLock: () => void;
  hasTracks: boolean;
  tracksActive: boolean;
  onTracks: () => void;
  loop: boolean;
  onLoop: () => void;
  volume: { canSet: boolean; value: number; muted: boolean; onMute: () => void; onChange: (v: number) => void };
  aspectLabel: string;
  aspectActive: boolean;
  onAspect: () => void;
  moreOpen: boolean;
  onMore: () => void;
  onFocus: () => void;
}

export function BottomBar(p: BottomBarProps) {
  const remaining = Math.max(0, p.duration - p.currentTime);
  const level = p.volume.muted ? 0 : p.volume.value;
  return (
    <div
      className={`${FADE} ${fade(p.visible, "bottom")} absolute inset-x-0 bottom-0 px-[max(1rem,env(safe-area-inset-left))] pb-[max(0.875rem,env(safe-area-inset-bottom))]`}
      style={{ zIndex: 10 }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onFocusCapture={p.onFocus}
    >
      <div className="flex items-center gap-3" style={{ textShadow: "0 1px 8px rgba(0,0,0,0.8)" }}>
        <span className="w-[3.75rem] shrink-0 text-right text-[0.8125rem] font-medium tabular-nums text-white/85">{formatClock(p.currentTime)}</span>
        <div className="min-w-0 flex-1">
          <Scrubber currentTime={p.currentTime} duration={p.duration} buffered={p.buffered} item={p.item} videoSrc={p.videoSrc}
            spriteVttUrl={p.spriteVttUrl} spriteImgUrl={p.spriteImgUrl} marks={p.marks} onSeek={p.onSeek} onScrubbing={p.onScrubbing} />
        </div>
        <button type="button" onClick={p.onToggleRemaining} aria-label={p.showRemaining ? "Ver duración total" : "Ver tiempo restante"}
          className="w-[3.75rem] shrink-0 text-left text-[0.8125rem] font-medium tabular-nums text-white/85 hover:text-white">
          {p.duration > 0 ? (p.showRemaining ? `-${formatClock(remaining)}` : formatClock(p.duration)) : "--:--"}
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <GlassGroup>
          <GroupButton label="Bloquear controles" onClick={p.onLock}><IconLock size={20} /></GroupButton>
          {p.hasTracks && <GroupButton label="Audio y subtítulos" active={p.tracksActive} onClick={p.onTracks}><IconSubtitles size={20} /></GroupButton>}
          <GroupButton label={p.loop ? "Repetir este vídeo: activado" : "Repetir este vídeo"} active={p.loop} onClick={p.onLoop}><IconRepeatOne size={20} /></GroupButton>
        </GlassGroup>

        <GlassGroup>
          <div className="group flex items-center">
            <GroupButton label={p.volume.muted ? "Activar sonido" : "Silenciar"} onClick={p.volume.onMute}>
              {level === 0 ? <IconMute size={20} /> : <IconVolume size={20} />}
            </GroupButton>
            {p.volume.canSet && (
              <input
                type="range" min={0} max={1} step={0.01} value={level} aria-label="Volumen"
                onChange={(e) => p.volume.onChange(Number(e.target.value))}
                className="player-range mr-2 hidden w-0 opacity-0 transition-[width,opacity] duration-200 group-hover:w-24 group-hover:opacity-100 group-focus-within:w-24 group-focus-within:opacity-100 sm:block"
                style={{ ["--fill" as string]: `${level * 100}%` }}
              />
            )}
          </div>
          <GroupButton label={`Formato: ${p.aspectLabel}`} active={p.aspectActive} onClick={p.onAspect}><IconAspect size={20} /></GroupButton>
          <GroupButton label="Más opciones" active={p.moreOpen} onClick={p.onMore}><IconMore size={20} /></GroupButton>
        </GlassGroup>
      </div>
    </div>
  );
}

/** Con los controles bloqueados solo queda este botón, que aparece al tocar la pantalla. */
export function LockOverlay({ visible, onUnlock, onReveal }: { visible: boolean; onUnlock: () => void; onReveal: () => void }) {
  return (
    <div className="absolute inset-0" style={{ zIndex: 15, touchAction: "manipulation" }} onClick={(e) => { e.stopPropagation(); onReveal(); }}>
      <div className={`${FADE} ${fade(visible, "top")} absolute left-1/2 top-[max(1rem,env(safe-area-inset-top))] -translate-x-1/2`}>
        <button type="button" onClick={(e) => { e.stopPropagation(); onUnlock(); }}
          className={`${GLASS} flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.875rem] font-semibold text-white active:scale-95`}>
          <IconUnlock size={18} /> Desbloquear
        </button>
      </div>
    </div>
  );
}

/** Aviso breve en el centro superior (formato, velocidad, marcador guardado…). */
export function Toast({ message }: { message: { text: string; key: number } | null }) {
  if (!message) return null;
  return (
    <div role="status" aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-[max(5.25rem,calc(env(safe-area-inset-top)+4.5rem))] flex justify-center"
      style={{ zIndex: 13 }}>
      <div key={message.key} data-player-anim style={{ animation: "playerToast 1.6s ease both" }}
        className={`${GLASS} whitespace-nowrap rounded-full px-4 py-2 text-[0.875rem] font-semibold text-white`}>{message.text}</div>
    </div>
  );
}
