import { expect, test } from "@playwright/test";
import {
  AB_EMPTY, DEFAULT_FILTERS, abLoopJump, addBookmark, aspectRatioOf, boxForRatio, dragToSeek, filtersToCss,
  formatClock, formatDelay, formatDelta, formatSpeed, nextAbLoop, nextAspect, normalizeDelay, normalizeSpeed,
  parseBookmarks, percentJump, removeBookmark, shiftCue, sleepRemainingSecs, sleepShouldPause, startSleepTimer,
  stepSpeed, updateFilter,
} from "../../lib/player/playback-tools";

test.describe("herramientas del reproductor", () => {
  test("formatea el tiempo con y sin horas", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(Number.NaN)).toBe("0:00");
    expect(formatDelta(35)).toBe("+0:35");
    expect(formatDelta(-12)).toBe("-0:12");
  });

  test("la velocidad se redondea, se limita y avanza por la lista", () => {
    expect(normalizeSpeed(1.234)).toBe(1.25);
    expect(normalizeSpeed(10)).toBe(4);
    expect(normalizeSpeed(0)).toBe(0.25);
    expect(normalizeSpeed(Number.NaN)).toBe(1);
    expect(stepSpeed(1, 1)).toBe(1.25);
    expect(stepSpeed(1, -1)).toBe(0.75);
    expect(stepSpeed(4, 1)).toBe(4);
    expect(stepSpeed(0.25, -1)).toBe(0.25);
    expect(formatSpeed(1.25)).toBe("1,25×");
    expect(formatSpeed(2)).toBe("2×");
  });

  test("el temporizador pausa al llegar la hora o al terminar el vídeo", () => {
    const timer = startSleepTimer(10, 1_000);
    expect(sleepRemainingSecs(timer, 1_000)).toBe(600);
    expect(sleepShouldPause(timer, 600_999, false)).toBe(false);
    expect(sleepShouldPause(timer, 601_000, false)).toBe(true);
    expect(sleepShouldPause({ kind: "end-of-video" }, 0, false)).toBe(false);
    expect(sleepShouldPause({ kind: "end-of-video" }, 0, true)).toBe(true);
    expect(startSleepTimer(0, 0)).toEqual({ kind: "off" });
  });

  test("la repetición A-B fija A, luego B, y la tercera vez se borra", () => {
    const a = nextAbLoop(AB_EMPTY, 10);
    expect(a).toEqual({ a: 10, b: null });
    expect(nextAbLoop(a, 10.2)).toEqual(a);
    const ab = nextAbLoop(a, 20);
    expect(ab).toEqual({ a: 10, b: 20 });
    expect(nextAbLoop({ a: 20, b: null }, 5)).toEqual({ a: 5, b: 20 });
    expect(nextAbLoop(ab, 30)).toEqual(AB_EMPTY);
    expect(abLoopJump(ab, 15)).toBeNull();
    expect(abLoopJump(ab, 20)).toBe(10);
    expect(abLoopJump(ab, 3)).toBe(10);
    expect(abLoopJump(a, 50)).toBeNull();
  });

  test("los filtros generan el CSS y respetan los límites", () => {
    expect(filtersToCss(DEFAULT_FILTERS)).toBe("none");
    const f = updateFilter(updateFilter(DEFAULT_FILTERS, "brightness", 1.5), "hue", 400);
    expect(f).toEqual({ ...DEFAULT_FILTERS, brightness: 1.5, hue: 180 });
    expect(filtersToCss(f)).toBe("brightness(1.5) hue-rotate(180deg)");
    expect(DEFAULT_FILTERS.brightness).toBe(1);
  });

  test("el encuadre recorre los modos y calcula la caja", () => {
    expect(nextAspect("fit")).toBe("fill");
    expect(nextAspect("2.39:1")).toBe("fit");
    expect(aspectRatioOf("fit")).toBeNull();
    expect(boxForRatio(16 / 9, 1000, 1000)).toEqual({ width: 1000, height: 563 });
    expect(boxForRatio(4 / 3, 1600, 900)).toEqual({ width: 1200, height: 900 });
  });

  test("los marcadores se ordenan, no se duplican y se leen con seguridad", () => {
    const one = addBookmark([], 30, "a");
    const two = addBookmark(one, 10, "b");
    expect(two.map((b) => b.time)).toEqual([10, 30]);
    expect(addBookmark(two, 30.4, "c")).toHaveLength(2);
    expect(one).toHaveLength(1);
    expect(removeBookmark(two, "a").map((b) => b.id)).toEqual(["b"]);
    expect(parseBookmarks(JSON.stringify(two))).toEqual(two);
    expect(parseBookmarks("no es json")).toEqual([]);
    expect(parseBookmarks(JSON.stringify([{ id: 1 }, { id: "x", label: "y", time: -3 }]))).toEqual([]);
  });

  test("el retraso de subtítulos se redondea y desplaza las frases", () => {
    expect(normalizeDelay(0.26)).toBe(0.3);
    expect(normalizeDelay(99)).toBe(30);
    expect(formatDelay(0)).toBe("Sin retraso");
    expect(formatDelay(-1.2)).toBe("-1,2 s");
    expect(shiftCue({ start: 5, end: 7 }, 1.5)).toEqual({ start: 6.5, end: 8.5 });
    expect(shiftCue({ start: 1, end: 3 }, -2)).toEqual({ start: 0, end: 2 });
  });

  test("saltos por número y por arrastre", () => {
    expect(percentJump(5, 200)).toBe(100);
    expect(percentJump(10, 200)).toBeNull();
    expect(percentJump(3, 0)).toBeNull();
    expect(dragToSeek(500, 1000, 3600)).toBe(45);
    expect(dragToSeek(1000, 1000, 30)).toBe(30);
  });
});
