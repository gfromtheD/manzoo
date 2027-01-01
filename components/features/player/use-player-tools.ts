"use client";

/**
 * Estado de las herramientas del reproductor que no dependen del motor: temporizador, repetición A-B, filtros de
 * imagen, formato, marcadores (guardados en este dispositivo), retraso de subtítulos, repetir y avisos breves.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AB_EMPTY, ASPECT_LABEL, DEFAULT_FILTERS, abLoopJump, addBookmark, bookmarksKey, nextAbLoop, nextAspect,
  normalizeDelay, parseBookmarks, removeBookmark, shiftCue, sleepRemainingSecs, sleepShouldPause, startSleepTimer,
  updateFilter, formatClock,
  type AbLoop, type AspectMode, type Bookmark, type SleepTimer, type VideoFilters,
} from "@/lib/player/playback-tools";

export function usePlayerTools({ titleId, video, onSleepPause }: {
  titleId: string;
  video: HTMLVideoElement | null;
  onSleepPause: () => void;
}) {
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string) => {
    setToast({ text, key: Date.now() });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1600);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // ── Temporizador ─────────────────────────────────────────────────────────
  const [sleep, setSleep] = useState<SleepTimer>({ kind: "off" });
  const [now, setNow] = useState(() => Date.now());
  const pauseRef = useRef(onSleepPause); pauseRef.current = onSleepPause;
  useEffect(() => {
    if (sleep.kind !== "at") return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (sleepShouldPause(sleep, t, false)) { setSleep({ kind: "off" }); pauseRef.current(); }
    }, 1000);
    return () => clearInterval(id);
  }, [sleep]);
  const sleepMinutes = useCallback((m: number) => { const t = Date.now(); setNow(t); setSleep(startSleepTimer(m, t)); say(`Se pausará en ${m} min`); }, [say]);
  const sleepEndOfVideo = useCallback(() => { setSleep({ kind: "end-of-video" }); say("Se parará al terminar"); }, [say]);
  const sleepOff = useCallback(() => setSleep({ kind: "off" }), []);
  /** Al acabar el vídeo: si el temporizador era «al terminar», se consume y el llamador no debe seguir al siguiente. */
  const consumeEndOfVideo = useCallback(() => {
    if (sleep.kind !== "end-of-video") return false;
    setSleep({ kind: "off" });
    return true;
  }, [sleep]);

  // ── Repetición A-B ───────────────────────────────────────────────────────
  const [ab, setAb] = useState<AbLoop>(AB_EMPTY);
  const abStep = useCallback(() => {
    const t = video?.currentTime ?? 0;
    setAb((cur) => {
      const next = nextAbLoop(cur, t);
      say(next.a === null ? "Repetición A-B quitada" : next.b === null ? `A en ${formatClock(next.a)}` : `Repitiendo ${formatClock(next.a)}–${formatClock(next.b)}`);
      return next;
    });
  }, [video, say]);
  const abClear = useCallback(() => setAb(AB_EMPTY), []);
  const checkAb = useCallback((t: number) => {
    const jump = abLoopJump(ab, t);
    if (jump !== null && video) video.currentTime = jump;
  }, [ab, video]);

  // ── Imagen ───────────────────────────────────────────────────────────────
  const [filters, setFilters] = useState<VideoFilters>(DEFAULT_FILTERS);
  const setFilter = useCallback((key: keyof VideoFilters, v: number) => setFilters((f) => updateFilter(f, key, v)), []);
  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  // ── Formato ──────────────────────────────────────────────────────────────
  const [aspect, setAspect] = useState<AspectMode>("fit");
  const cycleAspect = useCallback(() => setAspect((a) => { const n = nextAspect(a); say(ASPECT_LABEL[n]); return n; }), [say]);
  const pinchAspect = useCallback((dir: "in" | "out") => {
    const n: AspectMode = dir === "out" ? "fill" : "fit";
    setAspect(n);
    say(ASPECT_LABEL[n]);
  }, [say]);

  // ── Marcadores ───────────────────────────────────────────────────────────
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  useEffect(() => {
    try { setBookmarks(parseBookmarks(localStorage.getItem(bookmarksKey(titleId)))); } catch { setBookmarks([]); }
  }, [titleId]);
  const persist = useCallback((list: Bookmark[]) => {
    setBookmarks(list);
    try { localStorage.setItem(bookmarksKey(titleId), JSON.stringify(list)); } catch { /* almacenamiento lleno o bloqueado: queda en memoria */ }
  }, [titleId]);
  const addMark = useCallback(() => {
    const t = video?.currentTime ?? 0;
    persist(addBookmark(bookmarks, t, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`));
    say(`Marcador en ${formatClock(t)}`);
  }, [video, bookmarks, persist, say]);
  const removeMark = useCallback((id: string) => persist(removeBookmark(bookmarks, id)), [bookmarks, persist]);

  // ── Retraso de subtítulos ────────────────────────────────────────────────
  const [subtitleDelay, setSubtitleDelayState] = useState(0);
  const originals = useRef(new WeakMap<TextTrackCue, { start: number; end: number }>());
  const delayRef = useRef(0);
  const applyDelay = useCallback(() => {
    if (!video) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      const cues = video.textTracks[i]!.cues;
      if (!cues) continue;
      for (let j = 0; j < cues.length; j++) {
        const cue = cues[j]!;
        let orig = originals.current.get(cue);
        if (!orig) { orig = { start: cue.startTime, end: cue.endTime }; originals.current.set(cue, orig); }
        const shifted = shiftCue(orig, delayRef.current);
        cue.startTime = shifted.start;
        cue.endTime = shifted.end;
      }
    }
  }, [video]);
  const setSubtitleDelay = useCallback((d: number) => {
    const v = normalizeDelay(d);
    delayRef.current = v;
    setSubtitleDelayState(v);
    applyDelay();
  }, [applyDelay]);
  useEffect(() => {
    if (!video) return;
    const tracks = video.querySelectorAll("track");
    const onLoad = () => applyDelay();
    tracks.forEach((t) => t.addEventListener("load", onLoad));
    return () => tracks.forEach((t) => t.removeEventListener("load", onLoad));
  }, [video, applyDelay]);

  // ── Repetir este vídeo ───────────────────────────────────────────────────
  const [loop, setLoop] = useState(false);
  useEffect(() => { if (video) video.loop = loop; }, [video, loop]);
  const toggleLoop = useCallback(() => setLoop((l) => { say(l ? "Repetir: no" : "Repetir este vídeo"); return !l; }), [say]);

  return {
    toast, say,
    sleep, now, sleepLeft: sleepRemainingSecs(sleep, now), sleepMinutes, sleepEndOfVideo, sleepOff, consumeEndOfVideo,
    ab, abStep, abClear, checkAb,
    filters, setFilter, resetFilters,
    aspect, cycleAspect, pinchAspect,
    bookmarks, addMark, removeMark,
    subtitleDelay, setSubtitleDelay,
    loop, toggleLoop,
  };
}
