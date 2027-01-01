"use client";

/**
 * Barra de progreso del reproductor. Arrastre sin retraso con escuchas del documento, miniatura al pasar (sprite de
 * fotogramas si existe, si no un fotograma capturado o el cartel), marcas de los marcadores y tramo A-B.
 */
import { useEffect, useRef, useState } from "react";
import { PosterArt } from "@/components/ui/poster-art";
import { formatClock } from "@/lib/player/playback-tools";
import type { MediaItem } from "@/types/catalog";

const SPRITE_W = 160;
const THUMB_W = 160;
const THUMB_H = 90;

interface SpriteCue { start: number; end: number; x: number; y: number }

function parseVttTime(s: string): number {
  const parts = s.trim().split(":").map(Number);
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  return 0;
}

function parseSpriteVtt(text: string): { cues: SpriteCue[]; sheetW: number; sheetH: number } {
  const cues: SpriteCue[] = [];
  let sheetW = 0;
  let sheetH = 0;
  const blocks = text.split(/\r?\n\r?\n/);
  for (const block of blocks) {
    const lines = block.trim().split(/\r?\n/);
    const timeLine = lines.find((l) => l.includes("-->"));
    const urlLine = lines.find((l) => l.includes("#xywh="));
    if (!timeLine || !urlLine) continue;
    const [a, b] = timeLine.split("-->");
    const m = urlLine.match(/#xywh=(\d+),(\d+),(\d+),(\d+)/);
    if (!a || !b || !m) continue;
    const x = Number(m[1]); const y = Number(m[2]); const w = Number(m[3]); const h = Number(m[4]);
    cues.push({ start: parseVttTime(a), end: parseVttTime(b), x, y });
    sheetW = Math.max(sheetW, x + w);
    sheetH = Math.max(sheetH, y + h);
  }
  return { cues, sheetW, sheetH };
}

export interface ScrubberMarks { bookmarks: number[]; a: number | null; b: number | null }

export function Scrubber({
  currentTime, duration, buffered, item, videoSrc, spriteVttUrl, spriteImgUrl, marks, onSeek, onScrubbing,
}: {
  currentTime: number;
  duration: number;
  buffered: number;
  item: Pick<MediaItem, "style" | "kind" | "imageUrl">;
  videoSrc?: string;
  spriteVttUrl?: string;
  spriteImgUrl?: string;
  marks: ScrubberMarks;
  onSeek: (t: number) => void;
  onScrubbing?: (active: boolean) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbVidRef = useRef<HTMLVideoElement>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDragging = useRef(false);
  const stopDragRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDragRef.current?.(), []);

  const [isActive, setIsActive] = useState(false);
  const [hover, setHover] = useState<{ time: number; pct: number } | null>(null);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [sprite, setSprite] = useState<{ cues: SpriteCue[]; sheetW: number; sheetH: number }>({ cues: [], sheetW: 0, sheetH: 0 });

  useEffect(() => {
    if (!spriteVttUrl) return;
    let cancelled = false;
    fetch(spriteVttUrl)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((text) => { if (!cancelled) setSprite(parseSpriteVtt(text)); })
      .catch(() => { /* sin sprite: se usa el fotograma o el cartel */ });
    return () => { cancelled = true; };
  }, [spriteVttUrl]);

  function snap(t: number): number {
    if (!sprite.cues.length) return t;
    const cue = sprite.cues.find((c) => t >= c.start && t < c.end) ?? sprite.cues[sprite.cues.length - 1];
    return cue?.start ?? t;
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!trackRef.current || duration <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    isDragging.current = true;
    setIsActive(true);
    onScrubbing?.(true);
    const rect = trackRef.current.getBoundingClientRect();
    const pctOf = (clientX: number) => Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const apply = (clientX: number) => {
      const pct = pctOf(clientX);
      const time = (pct / 100) * duration;
      setHover({ time, pct });
      return time;
    };
    onSeek(snap(apply(e.clientX)));
    let raf: number | null = null;

    function stop() {
      isDragging.current = false;
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onCancel);
      stopDragRef.current = null;
      onScrubbing?.(false);
    }
    function onMove(ev: PointerEvent) {
      ev.preventDefault();
      const time = apply(ev.clientX);
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { onSeek(snap(time)); raf = null; });
    }
    function onUp(ev: PointerEvent) {
      onSeek(snap(apply(ev.clientX)));
      stop();
      if (ev.pointerType !== "mouse") { setIsActive(false); setHover(null); }
    }
    function onCancel() { stop(); setIsActive(false); setHover(null); }
    stopDragRef.current = stop;
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onCancel);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (isDragging.current || e.pointerType !== "mouse" || !trackRef.current || duration <= 0) return;
    const rect = trackRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    setHover({ time: (pct / 100) * duration, pct });
  }

  useEffect(() => {
    if (!hover || !videoSrc || sprite.cues.length) return;
    const vid = thumbVidRef.current;
    if (!vid || !Number.isFinite(hover.time)) return;
    function onSeeked() {
      const v = thumbVidRef.current;
      const ctx = thumbCanvasRef.current?.getContext("2d");
      if (!v || !ctx) return;
      try {
        ctx.drawImage(v, 0, 0, THUMB_W, THUMB_H);
        setFrameUrl(thumbCanvasRef.current!.toDataURL("image/jpeg", 0.8));
      } catch {
        setFrameUrl(null);
      }
    }
    vid.addEventListener("seeked", onSeeked, { once: true });
    vid.currentTime = hover.time;
    return () => vid.removeEventListener("seeked", onSeeked);
  }, [hover, videoSrc, sprite.cues.length]);

  useEffect(() => { if (!isActive) setFrameUrl(null); }, [isActive]);

  const ok = Number.isFinite(duration) && duration > 0;
  const pct = ok && Number.isFinite(currentTime) ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const bufPct = Number.isFinite(buffered) ? Math.max(0, Math.min(100, buffered * 100)) : 0;
  const at = (t: number) => `${Math.max(0, Math.min(100, (t / duration) * 100))}%`;
  const cue = hover && sprite.cues.length
    ? sprite.cues.find((c) => hover.time >= c.start && hover.time < c.end) ?? sprite.cues[sprite.cues.length - 1]
    : null;

  return (
    <div
      ref={trackRef}
      className="relative flex h-9 cursor-pointer touch-none select-none items-center"
      role="slider"
      aria-label="Progreso del vídeo"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration || 0)}
      aria-valuenow={Math.round(Math.min(duration || 0, Math.max(0, currentTime || 0)))}
      aria-valuetext={`${formatClock(currentTime)} de ${formatClock(duration)}`}
      tabIndex={0}
      onKeyDown={(event) => {
        const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 5 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -5 : null;
        if (step === null && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        event.stopPropagation();
        onSeek(event.key === "Home" ? 0 : event.key === "End" ? duration : Math.max(0, Math.min(duration, currentTime + (step ?? 0))));
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setIsActive(true); }}
      onPointerLeave={() => { if (!isDragging.current) { setIsActive(false); setHover(null); } }}
    >
      {videoSrc && (
        <>
          <video ref={thumbVidRef} src={videoSrc} muted preload="metadata" crossOrigin="anonymous" aria-hidden="true"
            style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
          <canvas ref={thumbCanvasRef} width={THUMB_W} height={THUMB_H} aria-hidden="true"
            style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
        </>
      )}

      {isActive && hover && ok && (
        <div
          className="pointer-events-none absolute flex flex-col items-center"
          style={{ bottom: "calc(100% + 8px)", left: `clamp(${THUMB_W / 2}px, ${hover.pct}%, calc(100% - ${THUMB_W / 2}px))`, transform: "translateX(-50%)" }}
        >
          <div className="relative overflow-hidden rounded-xl border border-white/15 bg-black shadow-[0_10px_30px_rgba(0,0,0,0.6)]" style={{ width: THUMB_W, height: THUMB_H }}>
            {cue && spriteImgUrl && sprite.sheetW > 0 ? (
              <div style={{
                width: THUMB_W, height: THUMB_H, backgroundImage: `url(${spriteImgUrl})`,
                backgroundPosition: `-${cue.x * (THUMB_W / SPRITE_W)}px -${cue.y * (THUMB_W / SPRITE_W)}px`,
                backgroundSize: `${sprite.sheetW * (THUMB_W / SPRITE_W)}px ${sprite.sheetH * (THUMB_W / SPRITE_W)}px`,
                backgroundRepeat: "no-repeat",
              }} />
            ) : frameUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={frameUrl} alt="" draggable={false} className="h-full w-full object-cover" />
            ) : (
              <PosterArt style={item.style} title="" kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
            )}
          </div>
          <span className="mt-1.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[0.75rem] font-semibold tabular-nums text-white">
            {formatClock(hover.time)}
          </span>
        </div>
      )}

      <div className="relative w-full rounded-full bg-white/22 transition-[height] duration-150" style={{ height: isActive ? 6 : 4 }}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-white/28" style={{ width: `${bufPct}%` }} />
        {ok && marks.a !== null && (
          <div className="absolute inset-y-0 rounded-full bg-[#E8B84B]/55"
            style={{ left: at(marks.a), width: marks.b !== null ? `calc(${at(marks.b)} - ${at(marks.a)})` : 3 }} />
        )}
        <div className="absolute inset-y-0 left-0 rounded-full bg-[#22B16B]" style={{ width: `${pct}%` }} />
        {ok && marks.bookmarks.map((t) => (
          <span key={t} aria-hidden="true" className="absolute top-1/2 h-2.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85"
            style={{ left: at(t) }} />
        ))}
      </div>

      <div
        className="pointer-events-none absolute top-1/2 rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-[width,height] duration-150"
        style={{ width: isActive ? 18 : 14, height: isActive ? 18 : 14, left: `${pct}%`, transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}
