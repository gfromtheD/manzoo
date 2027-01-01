/**
 * Reglas puras de las herramientas del reproductor: velocidad, temporizador, repetición A-B, filtros de imagen,
 * encuadre, marcadores y retraso de subtítulos. Las usan los controles de `components/features/player/controls/` y
 * las cubre `e2e/unit/playback-tools.spec.ts`. Nada aquí toca el DOM ni guarda estado.
 */

// ── Tiempo ────────────────────────────────────────────────────────────────────

/** 75 → "1:15"; 3725 → "1:02:05". Con un valor no válido devuelve "0:00". */
export function formatClock(totalSecs: number): string {
  if (!Number.isFinite(totalSecs) || totalSecs < 0) return "0:00";
  const s = Math.floor(totalSecs);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Diferencia con signo para los avisos de salto: 35 → "+0:35"; -12 → "-0:12". */
export function formatDelta(deltaSecs: number): string {
  const sign = deltaSecs < 0 ? "-" : "+";
  return `${sign}${formatClock(Math.abs(deltaSecs))}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// ── Velocidad ─────────────────────────────────────────────────────────────────

export const SPEED_MIN = 0.25;
export const SPEED_MAX = 4;
export const SPEED_STEP = 0.05;
export const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
/** Velocidad mientras se mantiene pulsado el vídeo. */
export const HOLD_SPEED = 2;

/** Redondea a pasos de 0,05 y la deja entre 0,25× y 4×. */
export function normalizeSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return 1;
  const stepped = Math.round(speed / SPEED_STEP) * SPEED_STEP;
  return Number(clamp(stepped, SPEED_MIN, SPEED_MAX).toFixed(2));
}

/** Sube o baja la velocidad al siguiente valor de la lista (atajos [ y ]). */
export function stepSpeed(current: number, direction: 1 | -1): number {
  const presets = [0.25, ...SPEED_PRESETS, 3, 4];
  if (direction > 0) return presets.find((p) => p > current + 1e-6) ?? SPEED_MAX;
  return [...presets].reverse().find((p) => p < current - 1e-6) ?? SPEED_MIN;
}

/** 1 → "1×"; 1.25 → "1,25×". */
export function formatSpeed(speed: number): string {
  return `${String(Number(speed.toFixed(2))).replace(".", ",")}×`;
}

// ── Temporizador de apagado ───────────────────────────────────────────────────

export type SleepTimer = { kind: "off" } | { kind: "at"; endsAt: number } | { kind: "end-of-video" };

/** Minutos que ofrece el temporizador; "end-of-video" se ofrece aparte. */
export const SLEEP_MINUTES = [5, 10, 15, 20, 30, 45, 60, 90] as const;

export function startSleepTimer(minutes: number, now: number): SleepTimer {
  if (!Number.isFinite(minutes) || minutes <= 0) return { kind: "off" };
  return { kind: "at", endsAt: now + minutes * 60_000 };
}

/** Segundos que faltan; null si no hay cuenta atrás por tiempo. */
export function sleepRemainingSecs(timer: SleepTimer, now: number): number | null {
  if (timer.kind !== "at") return null;
  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
}

/** Si el temporizador pide pausar ya. `ended` indica que el vídeo acaba de terminar. */
export function sleepShouldPause(timer: SleepTimer, now: number, ended: boolean): boolean {
  if (timer.kind === "at") return now >= timer.endsAt;
  if (timer.kind === "end-of-video") return ended;
  return false;
}

// ── Repetición A-B ────────────────────────────────────────────────────────────

export type AbLoop = { a: number | null; b: number | null };
export const AB_EMPTY: AbLoop = { a: null, b: null };
/** Tramo mínimo para que un bucle tenga sentido. */
const AB_MIN_SPAN = 0.5;

/**
 * Cada pulsación avanza un paso: fija A, fija B, y la tercera borra el bucle. Si B queda antes que A se intercambian;
 * si quedan casi en el mismo punto, B no se fija.
 */
export function nextAbLoop(loop: AbLoop, at: number): AbLoop {
  if (loop.a === null) return { a: at, b: null };
  if (loop.b === null) {
    if (Math.abs(at - loop.a) < AB_MIN_SPAN) return loop;
    return at > loop.a ? { a: loop.a, b: at } : { a: at, b: loop.a };
  }
  return AB_EMPTY;
}

/** Devuelve el punto al que volver, o null si no toca. */
export function abLoopJump(loop: AbLoop, currentTime: number): number | null {
  if (loop.a === null || loop.b === null) return null;
  return currentTime >= loop.b || currentTime < loop.a - 1 ? loop.a : null;
}

// ── Filtros de imagen ─────────────────────────────────────────────────────────

export interface VideoFilters { brightness: number; contrast: number; saturation: number; hue: number }
export const DEFAULT_FILTERS: VideoFilters = { brightness: 1, contrast: 1, saturation: 1, hue: 0 };
export const FILTER_LIMITS = {
  brightness: { min: 0.3, max: 2, step: 0.05 },
  contrast: { min: 0.3, max: 2, step: 0.05 },
  saturation: { min: 0, max: 3, step: 0.05 },
  hue: { min: -180, max: 180, step: 1 },
} as const;

export function isDefaultFilters(f: VideoFilters): boolean {
  return f.brightness === 1 && f.contrast === 1 && f.saturation === 1 && f.hue === 0;
}

/** Filtro CSS equivalente; "none" si todo está en su valor de partida. */
export function filtersToCss(f: VideoFilters): string {
  if (isDefaultFilters(f)) return "none";
  const parts: string[] = [];
  if (f.brightness !== 1) parts.push(`brightness(${f.brightness})`);
  if (f.contrast !== 1) parts.push(`contrast(${f.contrast})`);
  if (f.saturation !== 1) parts.push(`saturate(${f.saturation})`);
  if (f.hue !== 0) parts.push(`hue-rotate(${f.hue}deg)`);
  return parts.join(" ");
}

export function updateFilter(f: VideoFilters, key: keyof VideoFilters, value: number): VideoFilters {
  const { min, max } = FILTER_LIMITS[key];
  return { ...f, [key]: Number(clamp(value, min, max).toFixed(2)) };
}

// ── Encuadre ──────────────────────────────────────────────────────────────────

export type AspectMode = "fit" | "fill" | "stretch" | "16:9" | "4:3" | "2.39:1";
export const ASPECT_ORDER: readonly AspectMode[] = ["fit", "fill", "stretch", "16:9", "4:3", "2.39:1"];
export const ASPECT_LABEL: Record<AspectMode, string> = {
  fit: "Ajustar", fill: "Rellenar", stretch: "Estirar", "16:9": "16:9", "4:3": "4:3", "2.39:1": "Cinemascope 2,39:1",
};

export function nextAspect(mode: AspectMode): AspectMode {
  const i = ASPECT_ORDER.indexOf(mode);
  return ASPECT_ORDER[(i + 1) % ASPECT_ORDER.length] ?? "fit";
}

/** Proporción fija del modo (ancho/alto) o null para los modos que siguen a la pantalla. */
export function aspectRatioOf(mode: AspectMode): number | null {
  if (mode === "16:9") return 16 / 9;
  if (mode === "4:3") return 4 / 3;
  if (mode === "2.39:1") return 2.39;
  return null;
}

/** Caja del vídeo para una proporción fija dentro de la pantalla (letterbox o pillarbox). */
export function boxForRatio(ratio: number, viewW: number, viewH: number): { width: number; height: number } {
  if (viewW <= 0 || viewH <= 0) return { width: 0, height: 0 };
  return viewW / viewH > ratio
    ? { width: Math.round(viewH * ratio), height: viewH }
    : { width: viewW, height: Math.round(viewW / ratio) };
}

// ── Marcadores ────────────────────────────────────────────────────────────────

export interface Bookmark { id: string; time: number; label: string }
export const MAX_BOOKMARKS = 50;

/** Añade un marcador ordenado por tiempo; no duplica uno a menos de 1 s de otro. */
export function addBookmark(list: readonly Bookmark[], time: number, id: string): Bookmark[] {
  if (!Number.isFinite(time) || time < 0) return [...list];
  if (list.some((b) => Math.abs(b.time - time) < 1)) return [...list];
  const next = [...list, { id, time, label: `Marcador en ${formatClock(time)}` }];
  return next.sort((x, y) => x.time - y.time).slice(0, MAX_BOOKMARKS);
}

export function removeBookmark(list: readonly Bookmark[], id: string): Bookmark[] {
  return list.filter((b) => b.id !== id);
}

/** Lee la lista guardada, descartando entradas mal formadas. */
export function parseBookmarks(raw: string | null): Bookmark[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((b): b is Bookmark => typeof b === "object" && b !== null
        && typeof (b as Bookmark).id === "string" && typeof (b as Bookmark).label === "string"
        && typeof (b as Bookmark).time === "number" && Number.isFinite((b as Bookmark).time) && (b as Bookmark).time >= 0)
      .slice(0, MAX_BOOKMARKS);
  } catch {
    return [];
  }
}

export function bookmarksKey(titleId: string): string {
  return `manzoo-player-bookmarks:${titleId}`;
}

// ── Retraso de subtítulos ─────────────────────────────────────────────────────

export const SUBTITLE_DELAY_STEP = 0.1;
export const SUBTITLE_DELAY_LIMIT = 30;

export function normalizeDelay(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Number(clamp(Math.round(seconds * 10) / 10, -SUBTITLE_DELAY_LIMIT, SUBTITLE_DELAY_LIMIT).toFixed(1));
}

/** 0 → "Sin retraso"; 0.5 → "+0,5 s"; -1.2 → "-1,2 s". */
export function formatDelay(seconds: number): string {
  if (seconds === 0) return "Sin retraso";
  return `${seconds > 0 ? "+" : "-"}${Math.abs(seconds).toFixed(1).replace(".", ",")} s`;
}

/** Tiempos de una frase desplazados desde su original; nunca antes de 0. */
export function shiftCue(original: { start: number; end: number }, delay: number): { start: number; end: number } {
  const span = original.end - original.start;
  const start = Math.max(0, original.start + delay);
  return { start, end: start + span };
}

// ── Saltos ────────────────────────────────────────────────────────────────────

export const SEEK_STEP = 10;

/** Tecla numérica 0–9 → punto del vídeo (0 %, 10 %, … 90 %). */
export function percentJump(digit: number, duration: number): number | null {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9 || !Number.isFinite(duration) || duration <= 0) return null;
  return (duration * digit) / 10;
}

/** Arrastre horizontal → segundos: recorrer todo el ancho equivale a 90 s, o a la duración si es menor. */
export function dragToSeek(deltaX: number, width: number, duration: number): number {
  if (width <= 0 || !Number.isFinite(duration) || duration <= 0) return 0;
  return (deltaX / width) * Math.min(90, duration);
}
