"use client";

/**
 * Capa de gestos sobre el vídeo.
 * Táctil: un toque muestra u oculta los controles; doble toque a la izquierda o derecha salta 10 s (se acumula si se
 * repite); doble toque en el centro pausa; arrastrar en horizontal busca; en vertical, la mitad izquierda cambia el
 * brillo y la derecha el volumen (si el navegador lo deja); mantener pulsado reproduce a 2×; pellizcar ajusta o
 * rellena la pantalla.
 * Ratón: un clic pausa o reanuda y el doble clic pone la pantalla completa.
 */
import { useEffect, useRef, useState } from "react";
import { IconBack10, IconForward10, IconMute, IconSun, IconVolume } from "./player-icons";
import { GLASS } from "./glass";
import { HOLD_SPEED, SEEK_STEP, clamp, dragToSeek, formatClock, formatDelta, formatSpeed } from "@/lib/player/playback-tools";

const DOUBLE_TAP_MS = 280;
const LONG_PRESS_MS = 450;
const DRAG_THRESHOLD = 12;

export interface GestureHandlers {
  togglePlay: () => void;
  toggleControls: () => void;
  seekBy: (delta: number) => void;
  seekTo: (t: number) => void;
  getTime: () => number;
  getDuration: () => number;
  brightness: number;
  setBrightness: (v: number) => void;
  volume: number;
  muted: boolean;
  canSetVolume: boolean;
  setVolume: (v: number) => void;
  setHoldSpeed: (active: boolean) => void;
  pinch: (direction: "in" | "out") => void;
  toggleFullscreen: () => void;
}

type Drag =
  | { kind: "pending"; x: number; y: number; startX: number; startY: number; pointerType: string; at: number }
  | { kind: "seek"; startX: number; startTime: number; width: number; delta: number }
  | { kind: "brightness"; startY: number; start: number; height: number }
  | { kind: "volume"; startY: number; start: number; height: number }
  | { kind: "hold" }
  | { kind: "pinch"; startDist: number; done: boolean };

type Hud = { kind: "seek"; delta: number; target: number } | { kind: "brightness"; value: number } | { kind: "volume"; value: number } | { kind: "hold" } | null;

export function GestureLayer({ enabled, handlers }: { enabled: boolean; handlers: GestureHandlers }) {
  const h = useRef(handlers); h.current = handlers;
  const layerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ at: number; side: "left" | "center" | "right" } | null>(null);
  const [hud, setHud] = useState<Hud>(null);
  const [ripple, setRipple] = useState<{ side: "left" | "right"; total: number; key: number } | null>(null);
  const rippleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    for (const t of [tapTimer.current, holdTimer.current, rippleTimer.current]) if (t) clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!enabled && drag.current?.kind === "hold") h.current.setHoldSpeed(false);
    if (!enabled) { drag.current = null; setHud(null); }
  }, [enabled]);

  function sideOf(clientX: number): "left" | "center" | "right" {
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return "center";
    const x = (clientX - rect.left) / rect.width;
    return x < 0.35 ? "left" : x > 0.65 ? "right" : "center";
  }

  function clearHold() {
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; }
  }

  function doubleTapSeek(side: "left" | "right") {
    const delta = side === "left" ? -SEEK_STEP : SEEK_STEP;
    h.current.seekBy(delta);
    setRipple((r) => ({ side, total: r && r.side === side ? r.total + SEEK_STEP : SEEK_STEP, key: Date.now() }));
    if (rippleTimer.current) clearTimeout(rippleTimer.current);
    rippleTimer.current = setTimeout(() => setRipple(null), 700);
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!enabled) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      clearHold();
      const [a, b] = [...pointers.current.values()];
      drag.current = { kind: "pinch", startDist: Math.hypot(a!.x - b!.x, a!.y - b!.y), done: false };
      return;
    }
    if (e.pointerType === "mouse") return;
    drag.current = { kind: "pending", x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, pointerType: e.pointerType, at: Date.now() };
    clearHold();
    holdTimer.current = setTimeout(() => {
      if (drag.current?.kind !== "pending") return;
      drag.current = { kind: "hold" };
      h.current.setHoldSpeed(true);
      setHud({ kind: "hold" });
    }, LONG_PRESS_MS);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!enabled || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pinch") {
      if (d.done || pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()];
      const ratio = Math.hypot(a!.x - b!.x, a!.y - b!.y) / Math.max(1, d.startDist);
      if (ratio > 1.15 || ratio < 0.87) { h.current.pinch(ratio > 1 ? "out" : "in"); d.done = true; }
      return;
    }
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (d.kind === "pending") {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      clearHold();
      if (Math.abs(dx) > Math.abs(dy)) {
        if (!(h.current.getDuration() > 0)) { drag.current = null; return; }
        drag.current = { kind: "seek", startX: d.startX, startTime: h.current.getTime(), width: rect.width, delta: 0 };
      } else if (d.startX - rect.left < rect.width / 2) {
        drag.current = { kind: "brightness", startY: d.startY, start: h.current.brightness, height: rect.height };
      } else if (h.current.canSetVolume) {
        drag.current = { kind: "volume", startY: d.startY, start: h.current.muted ? 0 : h.current.volume, height: rect.height };
      } else {
        drag.current = null;
        return;
      }
    }
    const cur = drag.current;
    if (!cur) return;
    if (cur.kind === "seek") {
      const duration = h.current.getDuration();
      const raw = dragToSeek(e.clientX - cur.startX, cur.width, duration);
      const target = clamp(cur.startTime + raw, 0, duration);
      cur.delta = target - cur.startTime;
      setHud({ kind: "seek", delta: cur.delta, target });
    } else if (cur.kind === "brightness") {
      const value = clamp(cur.start + ((cur.startY - e.clientY) / (cur.height * 0.7)) * 1.2, 0.3, 1.5);
      h.current.setBrightness(Number(value.toFixed(2)));
      setHud({ kind: "brightness", value });
    } else if (cur.kind === "volume") {
      const value = clamp(cur.start + (cur.startY - e.clientY) / (cur.height * 0.7), 0, 1);
      h.current.setVolume(Number(value.toFixed(2)));
      setHud({ kind: "volume", value });
    }
  }

  function finish(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    pointers.current.delete(e.pointerId);
    clearHold();
    const d = drag.current;
    if (d?.kind === "pinch") { if (pointers.current.size === 0) drag.current = null; return; }
    drag.current = null;
    if (!d) return;
    if (d.kind === "hold") { h.current.setHoldSpeed(false); setHud(null); return; }
    if (d.kind === "seek") { if (!cancelled) h.current.seekTo(d.startTime + d.delta); setHud(null); return; }
    if (d.kind === "brightness" || d.kind === "volume") { setTimeout(() => setHud(null), 450); return; }
    if (cancelled || d.kind !== "pending") return;
    // Toque táctil corto.
    const side = sideOf(e.clientX);
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && now - prev.at < DOUBLE_TAP_MS && prev.side === side) {
      if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
      lastTap.current = { at: now, side };
      if (side === "center") h.current.togglePlay();
      else doubleTapSeek(side);
      return;
    }
    // Seguir sumando saltos con toques rápidos tras un doble toque.
    if (ripple && side !== "center" && side === ripple.side && prev && now - prev.at < DOUBLE_TAP_MS * 2) {
      lastTap.current = { at: now, side };
      doubleTapSeek(side);
      return;
    }
    lastTap.current = { at: now, side };
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { tapTimer.current = null; h.current.toggleControls(); }, DOUBLE_TAP_MS);
  }

  // Ratón: un clic pausa (con una espera corta para distinguirlo del doble clic, que pone la pantalla completa).
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (clickTimer.current) clearTimeout(clickTimer.current); }, []);
  function onMouseClick(e: React.MouseEvent<HTMLDivElement>) {
    const type = (e.nativeEvent as PointerEvent).pointerType;
    if (!enabled || type === "touch" || type === "pen") return;
    if (clickTimer.current) { clearTimeout(clickTimer.current); clickTimer.current = null; }
    if (e.detail >= 2) { h.current.toggleFullscreen(); return; }
    clickTimer.current = setTimeout(() => { clickTimer.current = null; h.current.togglePlay(); }, DOUBLE_TAP_MS - 60);
  }

  return (
    <>
      <div
        ref={layerRef}
        className="absolute inset-0"
        style={{ touchAction: "none", zIndex: 5 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onClick={onMouseClick}
        onContextMenu={(e) => { if (drag.current?.kind === "hold") e.preventDefault(); }}
      />

      {ripple && (
        <div key={ripple.key} data-player-anim aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 flex w-[38%] items-center justify-center ${ripple.side === "left" ? "left-0 rounded-r-[50%]" : "right-0 rounded-l-[50%]"}`}
          style={{ zIndex: 6, background: "radial-gradient(circle, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 70%)", animation: "playerRipple 0.7s ease-out both" }}>
          <div className="flex flex-col items-center gap-1 text-white">
            {ripple.side === "left" ? <IconBack10 size={34} /> : <IconForward10 size={34} />}
            <span className="text-[0.875rem] font-semibold tabular-nums">{ripple.side === "left" ? "-" : "+"}{ripple.total} s</span>
          </div>
        </div>
      )}

      {hud && (
        <div className="pointer-events-none absolute left-1/2 top-[max(5.25rem,calc(env(safe-area-inset-top)+4.5rem))] -translate-x-1/2" style={{ zIndex: 12 }} role="status" aria-live="polite">
          <div className={`${GLASS} flex items-center gap-2.5 rounded-full px-4 py-2 text-[0.9375rem] font-semibold tabular-nums text-white`}>
            {hud.kind === "seek" && <><span>{formatDelta(hud.delta)}</span><span className="text-white/50">{formatClock(hud.target)}</span></>}
            {hud.kind === "hold" && <span>{formatSpeed(HOLD_SPEED)} ▸▸</span>}
            {(hud.kind === "brightness" || hud.kind === "volume") && (
              <>
                {hud.kind === "brightness" ? <IconSun size={18} /> : hud.value === 0 ? <IconMute size={18} /> : <IconVolume size={18} />}
                <span className="relative h-1.5 w-28 overflow-hidden rounded-full bg-white/20">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-white"
                    style={{ width: `${hud.kind === "brightness" ? ((hud.value - 0.3) / 1.2) * 100 : hud.value * 100}%` }} />
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
