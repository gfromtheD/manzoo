/**
 * Cuándo se propone el siguiente título. Funciones puras: las usa `PlayerScreen` y las cubre
 * `e2e/unit/autoplay-countdown.spec.ts`.
 *
 * Dos momentos:
 * 1. Aviso discreto («A continuación»), que no tapa la obra ni corta nada. Sale solo cuando la obra ya ha terminado
 *    de contar algo: nunca en la primera mitad, nunca en vídeos de menos de un minuto, y con una ventana que crece
 *    con la duración. Si la obra tiene subtítulos, el final del último diálogo marca el inicio de los créditos y el
 *    aviso puede salir entonces, aunque falte más.
 * 2. Pantalla final, solo cuando el vídeo ha acabado de verdad, con una cuenta atrás corta para pasar al siguiente.
 *    Así nunca se corta una escena tras los créditos.
 */

/** Por debajo de esta duración no hay aviso previo: solo la pantalla final. */
export const MIN_DURATION_FOR_CARD = 60;
/** Parte de la duración que ocupa la ventana del aviso, con un mínimo y un máximo en segundos. */
const CARD_SHARE = 0.05;
export const CARD_MIN_SECS = 5;
export const CARD_MAX_SECS = 30;
/** El aviso nunca sale antes de esta parte de la obra. */
const EARLIEST_SHARE = 0.5;
/** Segundos de margen tras el último diálogo antes de dar la obra por terminada. */
export const CREDITS_GAP_SECS = 3;

/** Segundos antes del final en que aparece el aviso discreto; 0 si la obra es demasiado corta o sin duración. */
export function upNextWindowFor(durationSecs: number): number {
  if (!Number.isFinite(durationSecs) || durationSecs < MIN_DURATION_FOR_CARD) return 0;
  return Math.min(CARD_MAX_SECS, Math.max(CARD_MIN_SECS, durationSecs * CARD_SHARE));
}

/** ¿Debe verse el aviso discreto en este momento? `lastCueEnd` es el final del último subtítulo, si se conoce. */
export function shouldShowUpNext(currentSecs: number, durationSecs: number, lastCueEnd: number | null = null): boolean {
  const window = upNextWindowFor(durationSecs);
  if (window === 0 || !Number.isFinite(currentSecs)) return false;
  if (currentSecs < durationSecs * EARLIEST_SHARE || currentSecs >= durationSecs) return false;
  const creditsStart = lastCueEnd !== null && Number.isFinite(lastCueEnd) && lastCueEnd > durationSecs * EARLIEST_SHARE
    ? lastCueEnd + CREDITS_GAP_SECS
    : Number.POSITIVE_INFINITY;
  return currentSecs >= Math.min(creditsStart, durationSecs - window);
}

/** Cuenta atrás de la pantalla final: más corta en vídeos breves, para no esperar más que lo que dura la obra. */
export function endCountdownFor(durationSecs: number): number {
  return Number.isFinite(durationSecs) && durationSecs > 0 && durationSecs < 120 ? 5 : 8;
}

/** La cuenta atrás baja sola salvo que se haya parado a mano. */
export function shouldTickCountdown(secs: number | null, isRunning: boolean): boolean {
  return secs !== null && secs > 0 && isRunning;
}
