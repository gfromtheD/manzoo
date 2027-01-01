import { expect, test } from "@playwright/test";
import {
  CARD_MAX_SECS, CARD_MIN_SECS, CREDITS_GAP_SECS, endCountdownFor, shouldShowUpNext, shouldTickCountdown, upNextWindowFor,
} from "../../lib/player/autoplay-countdown";

test.describe("cuándo se propone el siguiente título", () => {
  test("los vídeos de menos de un minuto no tienen aviso previo, solo la pantalla final", () => {
    for (const d of [6, 15, 30, 59]) {
      expect(upNextWindowFor(d)).toBe(0);
      for (let t = 0; t < d; t += 0.5) expect(shouldShowUpNext(t, d)).toBe(false);
    }
  });

  test("la ventana crece con la duración entre 5 y 30 s", () => {
    expect(upNextWindowFor(66)).toBe(CARD_MIN_SECS);
    expect(upNextWindowFor(300)).toBe(15);
    expect(upNextWindowFor(2 * 3600)).toBe(CARD_MAX_SECS);
  });

  test("nunca sale en la primera mitad, aunque la obra sea corta", () => {
    expect(shouldShowUpNext(1, 66)).toBe(false);
    expect(shouldShowUpNext(32, 66)).toBe(false);
    expect(shouldShowUpNext(61, 66)).toBe(true);
  });

  test("sin subtítulos sale al entrar en la ventana final y se va al volver atrás", () => {
    const d = 1800;
    expect(shouldShowUpNext(d - 31, d)).toBe(false);
    expect(shouldShowUpNext(d - 29, d)).toBe(true);
    expect(shouldShowUpNext(d - 200, d)).toBe(false);
  });

  test("con subtítulos, el fin del último diálogo adelanta el aviso a los créditos", () => {
    const d = 5400;
    const lastCue = 5100; // cinco minutos de créditos
    expect(shouldShowUpNext(lastCue + 1, d, lastCue)).toBe(false);
    expect(shouldShowUpNext(lastCue + CREDITS_GAP_SECS, d, lastCue)).toBe(true);
    expect(shouldShowUpNext(5000, d, lastCue)).toBe(false);
  });

  test("un último subtítulo en la primera mitad no cuenta como créditos", () => {
    expect(shouldShowUpNext(1000, 3600, 900)).toBe(false);
  });

  test("con duración no válida no sale nunca", () => {
    for (const d of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) expect(shouldShowUpNext(100, d)).toBe(false);
  });

  test("la cuenta atrás final es de 5 s en vídeos breves y 8 s en el resto", () => {
    expect(endCountdownFor(66)).toBe(5);
    expect(endCountdownFor(1800)).toBe(8);
    expect(endCountdownFor(Number.NaN)).toBe(8);
  });

  test("el contador solo baja si está en marcha y no ha llegado a cero", () => {
    expect(shouldTickCountdown(5, true)).toBe(true);
    expect(shouldTickCountdown(5, false)).toBe(false);
    expect(shouldTickCountdown(null, true)).toBe(false);
    expect(shouldTickCountdown(0, true)).toBe(false);
  });
});
