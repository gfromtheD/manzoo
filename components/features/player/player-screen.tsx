"use client";

/**
 * Reproductor de películas y series.
 * La lógica de siempre (cargador, intro, motor HLS, progreso guardado, errores, «A continuación», apoyo al creador,
 * YouTube) se mantiene; la interfaz es nueva: transporte grande en el centro, barra de tiempo con miniaturas y
 * marcas, dos píldoras de herramientas, menú de opciones por páginas, gestos táctiles y bloqueo de pantalla.
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { workPath } from "@/lib/catalog/work-path";
import { useRouter } from "next/navigation";
import { PosterArt } from "@/components/ui/poster-art";
import { PlayerIntro } from "./player-intro";
import { useProgress } from "@/hooks/use-progress";
import { useSettingsPrefs, type SubtitleBackground, type SubtitleSize } from "@/hooks/use-settings-prefs";
import { useCastSupport } from "@/hooks/use-cast-support";
import { prefetchPlaybackSource, useMediaPlayback } from "@/hooks/use-media-playback";
import { playbackEndpointFor } from "@/lib/media/player-adapter";
import { DonationPanel } from "@/components/features/player/donation-panel";
import { supportMethods } from "@/lib/creator-support";
import { YouTubeVideo } from "@/components/features/player/youtube-video";
import { endCountdownFor, shouldShowUpNext, shouldTickCountdown } from "@/lib/player/autoplay-countdown";
import {
  ASPECT_LABEL, HOLD_SPEED, SEEK_STEP, aspectRatioOf, boxForRatio, clamp, filtersToCss, normalizeSpeed, percentJump, stepSpeed,
} from "@/lib/player/playback-tools";
import type { MediaItem } from "@/types/catalog";
import type { CreatorProfile } from "@/types/creator";
import { DonationBanner, GmaBufferingSpinner } from "./player-overlays";
import { EndScreen, UpNextCard } from "./controls/up-next";
import { BottomBar, LockOverlay, Toast, TopBar, Transport } from "./controls/player-chrome";
import { GestureLayer } from "./controls/gesture-layer";
import { PausedInfo } from "./controls/paused-info";
import { OptionsSheet, type Credit, type SheetView } from "./controls/options-sheet";
import { usePlayerTools } from "./use-player-tools";
import styles from "./player-screen.module.css";

/** Estilo de los subtítulos elegido en Configuración (se aplica con ::cue sobre la pista nativa). */
const SUBTITLE_SIZE_CLASS: Record<SubtitleSize, string> = { s: styles.subsSmall ?? "", m: styles.subsMedium ?? "", l: styles.subsLarge ?? "" };
const SUBTITLE_BACKGROUND_CLASS: Record<SubtitleBackground, string> = { shadow: styles.subsShadow ?? "", box: styles.subsBox ?? "", none: styles.subsNone ?? "" };

const OBJECT_FIT = { fit: "contain", fill: "cover", stretch: "fill" } as const;
const HIDE_AFTER_MS = 3000;
const LOCK_HINT_MS = 2500;
const KEY_SEEK = 5;
const VOLUME_STEP = 0.05;

function parseCredits(author: string): Array<{ name: string; role: string }> {
  return author
    .split(/[,;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const colonMatch = part.match(/^([^:]{2,30}):\s*(.+)$/);
      if (colonMatch) return { role: colonMatch[1]!.trim(), name: colonMatch[2]!.trim() };
      const parenMatch = part.match(/^(.+?)\s*\(([^)]+)\)$/);
      if (parenMatch) return { name: parenMatch[1]!.trim(), role: parenMatch[2]!.trim() };
      return { name: part, role: "" };
    });
}

function isYouTubeUrl(url: string): boolean {
  return url.includes("youtube.com") || url.includes("youtu.be");
}

function toYouTubeEmbed(url: string): string {
  if (url.includes("youtube.com/embed/")) return url;
  const short = url.match(/youtu\.be\/([^?&]+)/);
  if (short) return `https://www.youtube.com/embed/${short[1]}?autoplay=1`;
  const watch = url.match(/[?&]v=([^&]+)/);
  if (watch) return `https://www.youtube.com/embed/${watch[1]}?autoplay=1`;
  return url + (url.includes("?") ? "&" : "?") + "autoplay=1";
}

function parseDuration(item: MediaItem): number {
  if (item.kind === "series") return 45 * 60;
  const h = item.runtime.match(/(\d+)h/);
  const m = item.runtime.match(/(\d+)m/);
  return (h ? parseInt(h[1] ?? "0") * 3600 : 0) + (m ? parseInt(m[1] ?? "0") * 60 : 0);
}

/** iPhone y iPad no dejan cambiar el volumen desde la web (solo con los botones del aparato). */
function detectVolumeControl(): boolean {
  try {
    const probe = document.createElement("audio");
    probe.volume = 0.5;
    return probe.volume === 0.5;
  } catch { return false; }
}

type PipVideo = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitPresentationMode?: string;
};

interface PlayerScreenProps {
  readonly item:        MediaItem;
  readonly nextItem?:   MediaItem;
  readonly nextUrl?:    string;
  readonly creator?:    CreatorProfile | null;
  readonly initialTime?: number;
}

/** Si el origen tarda más que esto, la intro empieza igual (el reproductor sigue cargando y avisa si falla). */
const MAX_LOADER_MS = 10_000;

export function PlayerScreen({ item, nextItem, nextUrl, creator, initialTime }: PlayerScreenProps) {
  const router   = useRouter();
  const duration = parseDuration(item);

  // Arranque como en las plataformas grandes: primero el cargador (se prepara lo pesado: el origen firmado del motor), luego la
  // intro de Manzoo (debajo se descargan en pausa y sin sonido los primeros segundos) y al terminar el vídeo empieza sin esperas.
  // Los títulos históricos (MP4/YouTube) no tienen nada que preparar y van directos a la intro.
  const [phase, setPhase] = useState<"loading" | "intro" | "ready">(() => (playbackEndpointFor(item) ? "loading" : "intro"));
  const showSplash = phase !== "ready";
  const [currentTime, setCurrentTime]       = useState(0);
  const [playing, setPlaying]               = useState(true);
  const [muted, setMuted]                   = useState(false);
  const [volume, setVolume]                 = useState(1.0);
  const [buffered, setBuffered]             = useState(0);
  const [buffering, setBuffering]           = useState(false);
  const [videoError, setVideoError]         = useState(false);
  const [ccTrack, setCcTrack]               = useState<string | null>(null);
  const { prefs: subtitlePrefs, isLoaded: subtitlePrefsLoaded } = useSettingsPrefs();
  const [showDonation,  setShowDonation]    = useState(false);
  const [showDonationPanel, setShowDonationPanel] = useState(false);
  const donationShown = useRef(false);
  const endedRef = useRef(false);
  const hasSupport = supportMethods(creator ?? null).length > 0;
  const [playbackSpeed, setPlaybackSpeed]   = useState(1);
  const [holdSpeed, setHoldSpeed]           = useState(false);
  const effectiveRate = holdSpeed ? HOLD_SPEED : playbackSpeed;
  const [autoplayNext, setAutoplayNext]     = useState(true);

  const [isFullscreen, setIsFullscreen]     = useState(false);
  const [showControls, setShowControls]     = useState(true);
  const [showRemaining, setShowRemaining]   = useState(false);
  // Siguiente título: aviso discreto durante los créditos y pantalla final con cuenta atrás al acabar.
  const [upNextDismissed, setUpNextDismissed] = useState(false);
  const [endScreen, setEndScreen]           = useState(false);
  const [countdownSecs, setCountdownSecs]   = useState<number | null>(null);
  const [countdownTotal, setCountdownTotal] = useState(8);
  const [lastCueEnd, setLastCueEnd]         = useState<number | null>(null);
  const [sheetView, setSheetView]           = useState<SheetView | null>(null);
  const [locked, setLocked]                 = useState(false);
  const [lockHint, setLockHint]             = useState(false);
  const [scrubbing, setScrubbing]           = useState(false);
  const [canSetVolume, setCanSetVolume]     = useState(true);
  const [pip, setPip]                       = useState({ supported: false, active: false });
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [viewSize, setViewSize]             = useState({ w: 0, h: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef     = useRef<HTMLVideoElement | null>(null);
  // Títulos del motor multimedia: el resolvedor autorizado entrega HLS firmado y lo renueva antes de caducar.
  // Los históricos (MP4 de R2 o YouTube) no lo usan: el hook queda desactivado y el reproductor sigue como siempre.
  const managedEndpoint = playbackEndpointFor(item);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    setVideoElement(element);
  }, []);
  const managed = useMediaPlayback(videoElement, managedEndpoint, managedEndpoint !== null && videoElement !== null, null,
    { playing: playing && !showSplash, volume, muted: muted || showSplash, rate: effectiveRate });
  // Cargador: en cuanto el origen está preparado (o falla, y entonces el reproductor muestra su error) empieza la intro.
  useEffect(() => {
    if (!managedEndpoint) return;
    let alive = true;
    const fallback = setTimeout(() => { if (alive) setPhase((p) => (p === "loading" ? "intro" : p)); }, MAX_LOADER_MS);
    void prefetchPlaybackSource(managedEndpoint).finally(() => { if (alive) setPhase((p) => (p === "loading" ? "intro" : p)); });
    return () => { alive = false; clearTimeout(fallback); };
  }, [managedEndpoint]);

  const tools = usePlayerTools({ titleId: item.id, video: videoElement, onSleepPause: () => setPlaying(false) });

  const hideTimer         = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockHintTimer     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bufferTimeoutRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bufferDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playingRef          = useRef(playing);
  const lastSaveRef         = useRef(0);
  const currentTimeRef      = useRef(0);
  const hasPlayedOnce       = useRef(false);
  const navigatedRef        = useRef(false);
  const activeDurationRef   = useRef(0);
  const holdRef             = useRef({ sheet: false, scrubbing: false });
  holdRef.current = { sheet: sheetView !== null, scrubbing };
  useEffect(() => { playingRef.current = playing; }, [playing]);
  const splashRef = useRef(showSplash); splashRef.current = showSplash;
  useEffect(() => { currentTimeRef.current = currentTime; }, [currentTime]);

  // ── Progreso guardado ─────────────────────────────────────────────────────
  const { saveProgress, getProgress } = useProgress();
  const saveProgressRef = useRef<typeof saveProgress>(saveProgress);
  useEffect(() => { saveProgressRef.current = saveProgress; }, [saveProgress]);

  // Al tener los metadatos, salta a la posición guardada.
  function handleLoadedMetadata() {
    const vid = videoRef.current;
    if (!vid) return;
    if (initialTime && initialTime > 0) {
      vid.currentTime = initialTime;
      return;
    }
    const saved = getProgress(item.numericId);
    if (saved && !saved.completed && saved.currentTime > 10 && isFinite(saved.currentTime)) {
      vid.currentTime = saved.currentTime;
    }
  }

  function handleWaiting() {
    if (bufferDebounceRef.current) clearTimeout(bufferDebounceRef.current);
    bufferDebounceRef.current = setTimeout(() => {
      bufferDebounceRef.current = null;
      setBuffering(true);
    }, 300);
    if (bufferTimeoutRef.current) clearTimeout(bufferTimeoutRef.current);
    bufferTimeoutRef.current = setTimeout(() => {
      bufferTimeoutRef.current = null;
      if (bufferDebounceRef.current) { clearTimeout(bufferDebounceRef.current); bufferDebounceRef.current = null; }
      setBuffering(false);
      // Solo se avisa de «sin conexión» si el vídeo ya había empezado: una primera carga lenta no es perder la conexión.
      if (hasPlayedOnce.current) {
        setVideoError(true);
        setPlaying(false);
      }
    }, 10_000);
  }

  function handlePlaying() {
    endedRef.current = false;
    setEndScreen(false);
    setCountdownSecs(null);
    hasPlayedOnce.current = true;
    if (bufferDebounceRef.current) { clearTimeout(bufferDebounceRef.current); bufferDebounceRef.current = null; }
    if (bufferTimeoutRef.current)  { clearTimeout(bufferTimeoutRef.current);  bufferTimeoutRef.current  = null; }
    setBuffering(false);
    setVideoError(false);
  }

  function handleVideoError() {
    if (bufferDebounceRef.current) { clearTimeout(bufferDebounceRef.current); bufferDebounceRef.current = null; }
    if (bufferTimeoutRef.current)  { clearTimeout(bufferTimeoutRef.current);  bufferTimeoutRef.current  = null; }
    setBuffering(false);
    if (hasPlayedOnce.current) {
      setVideoError(true);
      setPlaying(false);
    }
  }

  // Guarda el progreso cada 5 s, mantiene la repetición A-B y lanza «A continuación» leyendo la duración real del vídeo.
  function handleTimeUpdate() {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime;
    setCurrentTime(t);
    tools.checkAb(t);

    const now = Date.now();
    if (now - lastSaveRef.current >= 5000 && t > 10 && vid.duration > 0) {
      lastSaveRef.current = now;
      saveProgress(item.numericId, t, t / vid.duration >= 0.95);
    }
  }

  // Cerrar: pausa, guarda y vuelve a la pantalla anterior.
  async function handleClose() {
    const vid = videoRef.current;
    vid?.pause();
    const ct  = vid ? vid.currentTime : currentTimeRef.current;
    const dur = vid?.duration ?? (duration > 0 ? duration : 0);
    if (ct > 10) {
      await saveProgressRef.current(item.numericId, ct, dur > 0 && ct / dur >= 0.95);
    }
    router.back();
  }

  function handlePlayNext() {
    if (!nextItem || !nextUrl || navigatedRef.current) return;
    navigatedRef.current = true;
    router.replace(nextUrl);
  }

  function handlePlaybackEnded() {
    if (endedRef.current) return;
    endedRef.current = true;
    setPlaying(false);
    void saveProgress(item.numericId, videoRef.current?.duration ?? duration, true);
    // Temporizador «al terminar este vídeo»: se queda aquí, sin pasar al siguiente.
    if (tools.consumeEndOfVideo()) {
      tools.say("Temporizador: fin del vídeo");
      return;
    }
    if (hasSupport) {
      donationShown.current = true;
      setShowDonation(false);
      setShowDonationPanel(true);
    } else if (nextItem && !navigatedRef.current) {
      const total = endCountdownFor(videoRef.current?.duration ?? duration);
      setEndScreen(true);
      setCountdownTotal(total);
      setCountdownSecs(autoplayNext ? total : null);
    }
  }

  // Guardado de respaldo al desmontar (atrás del navegador, redirección…).
  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      vid?.pause();
      if (vid && vid.currentTime > 10 && vid.duration > 0) {
        void saveProgressRef.current(item.numericId, vid.currentTime, vid.currentTime / vid.duration >= 0.95);
        return;
      }
      const ct = currentTimeRef.current;
      if (ct > 10) {
        void saveProgressRef.current(item.numericId, ct, duration > 0 && ct / duration >= 0.95);
      }
    };
  }, [item.numericId, duration]);

  const subtitleProxyUrl = item.subtitleUrl
    ? `/api/subtitle-proxy?url=${encodeURIComponent(item.subtitleUrl)}`
    : null;

  const mp4Url     = item.r2VideoUrl ?? null;
  const youtubeUrl = !mp4Url && item.videoUrl && isYouTubeUrl(item.videoUrl)
    ? toYouTubeEmbed(item.videoUrl) : null;
  const hasVideo = Boolean(mp4Url || youtubeUrl || managedEndpoint);
  const isYT     = Boolean(youtubeUrl);
  const usesVideoElement = Boolean(mp4Url || managedEndpoint);

  // Miniaturas de la barra de tiempo: el VTT por el proxy del mismo origen (CORS) y la imagen directa de R2.
  const spriteVttUrl = mp4Url ? `/api/sprites/${item.id}` : null;
  const spriteImgUrl = mp4Url ? `${new URL(mp4Url).origin}/sprites/${item.id}.jpg` : null;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (playing && !showSplash) vid.play().catch((err: unknown) => {
      // AbortError: autoPlay y play() se cruzaron; el vídeo sigue, no pasa nada.
      if (err instanceof DOMException && err.name === "AbortError") return;
      setPlaying(false);
    });
    else vid.pause();
  }, [playing, showSplash]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted  = muted || showSplash;
    vid.volume = muted ? 0 : volume;
  }, [muted, volume, showSplash]);

  useEffect(() => {
    const vid = videoRef.current;
    if (vid) vid.playbackRate = effectiveRate;
  }, [effectiveRate, videoElement]);

  // Subtítulos: la elección de aquí manda sobre la pista nativa.
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !subtitleProxyUrl) return;
    for (let i = 0; i < vid.textTracks.length; i++) {
      vid.textTracks[i]!.mode = ccTrack ? "showing" : "hidden";
    }
  }, [ccTrack, subtitleProxyUrl, videoElement]);

  // Configuración → «Subtítulos al empezar»: se encienden solos si la obra los tiene.
  useEffect(() => {
    if (subtitlePrefsLoaded && subtitlePrefs.subtitlesOn && subtitleProxyUrl) setCcTrack((current) => current ?? "sub");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtitlePrefsLoaded, subtitleProxyUrl]);

  // Reloj propio para obras sin vídeo y para YouTube (su iframe no da el tiempo). Parado durante la intro.
  useEffect(() => {
    if ((hasVideo && !isYT) || !playing || showSplash) return;
    const id = setInterval(() => {
      setCurrentTime((t) => {
        const next = t + 1;
        if (duration > 0 && next >= duration) { setPlaying(false); return duration; }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, duration, hasVideo, isYT, showSplash]);

  // Guardado periódico para YouTube (el vídeo propio usa handleTimeUpdate).
  useEffect(() => {
    if (!isYT || currentTime <= 10) return;
    const now = Date.now();
    if (now - lastSaveRef.current < 5000) return;
    lastSaveRef.current = now;
    saveProgress(item.numericId, currentTime, duration > 0 && currentTime / duration >= 0.95);
  }, [currentTime, isYT, duration, item.numericId, saveProgress]);

  // ── Siguiente título ──────────────────────────────────────────────────────
  // Obras sin vídeo propio (reloj interno): al llegar al final cuenta como terminada.
  useEffect(() => {
    if (usesVideoElement || isYT || duration <= 0 || currentTime < duration) return;
    handlePlaybackEnded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime, duration, usesVideoElement, isYT]);

  // Final del último subtítulo: indica cuándo empiezan los créditos.
  useEffect(() => {
    const vid = videoElement;
    if (!vid || !subtitleProxyUrl) return;
    const read = () => {
      let last = 0;
      for (let i = 0; i < vid.textTracks.length; i++) {
        const cues = vid.textTracks[i]!.cues;
        if (cues?.length) last = Math.max(last, cues[cues.length - 1]!.endTime - tools.subtitleDelay);
      }
      setLastCueEnd(last > 0 ? last : null);
    };
    read();
    const tracks = vid.querySelectorAll("track");
    tracks.forEach((t) => t.addEventListener("load", read));
    return () => tracks.forEach((t) => t.removeEventListener("load", read));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoElement, subtitleProxyUrl]);

  // Si vuelve a la primera mitad, el aviso podrá salir otra vez aunque lo cerrara.
  useEffect(() => {
    if (upNextDismissed && activeDurationRef.current > 0 && currentTime < activeDurationRef.current / 2) setUpNextDismissed(false);
  }, [currentTime, upNextDismissed]);

  // La cuenta atrás de la pantalla final baja sola; «Esperar» la para.
  useEffect(() => {
    if (!shouldTickCountdown(countdownSecs, endScreen)) return;
    const id = setTimeout(() => setCountdownSecs((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [countdownSecs, endScreen]);

  useEffect(() => {
    if (countdownSecs === 0 && endScreen) handlePlayNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdownSecs, endScreen]);

  function replayFromEnd() {
    setEndScreen(false);
    setCountdownSecs(null);
    setUpNextDismissed(true);
    handleRestart();
  }

  // ── Mostrar y ocultar los controles ───────────────────────────────────────
  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    // Lo que se toca dentro del iframe de YouTube no llega aquí: su barra queda siempre a mano.
    if (isYT) return;
    hideTimer.current = setTimeout(() => {
      const active = document.activeElement;
      const keyboardControlFocused = active instanceof HTMLElement
        && containerRef.current?.contains(active) && active.matches(":focus-visible");
      if (playingRef.current && !keyboardControlFocused && !holdRef.current.sheet && !holdRef.current.scrubbing) setShowControls(false);
    }, HIDE_AFTER_MS);
  }, [isYT]);

  const revealControls = useCallback(() => {
    setShowControls(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    if (!playing) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setShowControls(true);
    } else {
      scheduleHide();
    }
  }, [playing, scheduleHide]);

  useEffect(() => { if (sheetView === null && !scrubbing) scheduleHide(); }, [sheetView, scrubbing, scheduleHide]);

  useEffect(() => () => {
    for (const t of [hideTimer.current, lockHintTimer.current, bufferTimeoutRef.current, bufferDebounceRef.current]) if (t) clearTimeout(t);
  }, []);

  // ── Acciones ──────────────────────────────────────────────────────────────
  function togglePlay() {
    setPlaying((p) => !p);
    revealControls();
  }

  function seek(delta: number) {
    const vid = videoRef.current;
    if (vid) vid.currentTime = clamp(vid.currentTime + delta, 0, Number.isFinite(vid.duration) ? vid.duration : Infinity);
    else setCurrentTime((t) => clamp(t + delta, 0, duration));
  }

  function seekTo(t: number) {
    if (!isFinite(t)) return;
    const vid = videoRef.current;
    if (vid) vid.currentTime = t;
    else setCurrentTime(clamp(t, 0, duration));
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else containerRef.current?.requestFullscreen().catch(() => undefined);
  }

  function togglePip() {
    const vid = videoRef.current as PipVideo | null;
    if (!vid) return;
    if (document.pictureInPictureElement) { void document.exitPictureInPicture().catch(() => undefined); return; }
    if (document.pictureInPictureEnabled && vid.requestPictureInPicture) { void vid.requestPictureInPicture().catch(() => undefined); return; }
    if (vid.webkitSetPresentationMode) vid.webkitSetPresentationMode(vid.webkitPresentationMode === "picture-in-picture" ? "inline" : "picture-in-picture");
  }

  function handleAirPlay() {
    const vid = videoRef.current as HTMLVideoElement & { webkitShowPlaybackTargetPicker?: () => void };
    vid?.webkitShowPlaybackTargetPicker?.();
  }

  function handleCast() {
    const vid = videoRef.current;
    if (!vid) return;
    // Chrome: API Remote Playback, abre el selector de dispositivos.
    type RemotePlayback = { prompt: () => Promise<void> };
    const remote = (vid as HTMLVideoElement & { remote?: RemotePlayback }).remote;
    if (remote) { void remote.prompt().catch(() => { /* sin dispositivos */ }); return; }
    (vid as HTMLVideoElement & { webkitShowPlaybackTargetPicker?: () => void }).webkitShowPlaybackTargetPicker?.();
  }

  function handleRestart() {
    seekTo(0);
    endedRef.current = false;
    setPlaying(true);
    revealControls();
  }

  function changeSpeed(s: number) {
    const v = normalizeSpeed(s);
    setPlaybackSpeed(v);
  }

  function changeVolume(v: number) {
    setVolume(clamp(v, 0, 1));
    setMuted(v <= 0);
  }

  function lock() {
    setSheetView(null);
    setLocked(true);
    setShowControls(false);
    flashLockHint();
  }

  function flashLockHint() {
    setLockHint(true);
    if (lockHintTimer.current) clearTimeout(lockHintTimer.current);
    lockHintTimer.current = setTimeout(() => setLockHint(false), LOCK_HINT_MS);
  }

  function unlock() {
    setLocked(false);
    setLockHint(false);
    revealControls();
  }

  // ── Capacidades del navegador ─────────────────────────────────────────────
  const [supportsAirPlay, setSupportsAirPlay] = useState(false);
  const isCastAvailable = useCastSupport();
  useEffect(() => {
    setSupportsAirPlay(!isYT && "WebKitPlaybackTargetAvailabilityEvent" in window);
    setCanSetVolume(detectVolumeControl());
    setFullscreenSupported(Boolean(document.fullscreenEnabled));
  }, [isYT]);

  useEffect(() => {
    const vid = videoElement as PipVideo | null;
    if (!vid) return;
    vid.setAttribute("x-webkit-airplay", "allow");
    const supported = (document.pictureInPictureEnabled && typeof vid.requestPictureInPicture === "function")
      || Boolean(vid.webkitSupportsPresentationMode?.("picture-in-picture"));
    const sync = () => setPip({
      supported,
      active: document.pictureInPictureElement === vid || vid.webkitPresentationMode === "picture-in-picture",
    });
    sync();
    vid.addEventListener("enterpictureinpicture", sync);
    vid.addEventListener("leavepictureinpicture", sync);
    vid.addEventListener("webkitpresentationmodechanged", sync);
    return () => {
      vid.removeEventListener("enterpictureinpicture", sync);
      vid.removeEventListener("leavepictureinpicture", sync);
      vid.removeEventListener("webkitpresentationmodechanged", sync);
    };
  }, [videoElement]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setViewSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Teclado ───────────────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { if (sheetView) { e.preventDefault(); setSheetView(null); } return; }
      if (showDonationPanel || locked || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      // Espacio o Intro sobre un botón lo pulsan; el resto de atajos funcionan aunque haya un botón enfocado.
      if ((e.key === " " || e.key === "Enter") && target?.closest("button, a, [role=\"slider\"]")) return;
      if (isYT) { if (e.key === "f" || e.key === "F") toggleFullscreen(); return; }
      const vid = videoRef.current;
      const total = vid && Number.isFinite(vid.duration) ? vid.duration : duration;
      let handled = true;
      switch (e.key) {
        case " ": case "k": case "K": togglePlay(); break;
        case "j": case "J": seek(-SEEK_STEP); break;
        case "l": case "L": seek(SEEK_STEP); break;
        case "ArrowLeft":  seek(-KEY_SEEK); break;
        case "ArrowRight": seek(KEY_SEEK); break;
        case "ArrowUp":    if (canSetVolume) { changeVolume((muted ? 0 : volume) + VOLUME_STEP); tools.say(`Volumen ${Math.round(clamp(volume + VOLUME_STEP, 0, 1) * 100)} %`); } break;
        case "ArrowDown":  if (canSetVolume) { changeVolume((muted ? 0 : volume) - VOLUME_STEP); tools.say(`Volumen ${Math.round(clamp(volume - VOLUME_STEP, 0, 1) * 100)} %`); } break;
        case "m": case "M": setMuted((m) => !m); break;
        case "f": case "F": if (fullscreenSupported) toggleFullscreen(); break;
        case "c": case "C": if (subtitleProxyUrl) { setCcTrack((c) => (c ? null : "sub")); tools.say(ccTrack ? "Subtítulos: no" : "Subtítulos: sí"); } break;
        case "[": changeSpeed(stepSpeed(playbackSpeed, -1)); break;
        case "]": changeSpeed(stepSpeed(playbackSpeed, 1)); break;
        case "=": changeSpeed(1); break;
        case "a": case "A": tools.abStep(); break;
        case "b": case "B": tools.addMark(); break;
        default: {
          const jump = /^[0-9]$/.test(e.key) ? percentJump(Number(e.key), total) : null;
          if (jump !== null) seekTo(jump); else handled = false;
        }
      }
      if (handled) { e.preventDefault(); revealControls(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Velocidad elegida: aviso breve (no durante el «mantén para 2×»).
  const firstSpeed = useRef(true);
  useEffect(() => {
    if (firstSpeed.current) { firstSpeed.current = false; return; }
    tools.say(`Velocidad ${playbackSpeed.toLocaleString("es-ES")}×`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackSpeed]);

  const mediaDuration = videoElement?.duration;
  const activeDuration = typeof mediaDuration === "number" && Number.isFinite(mediaDuration) && mediaDuration > 0
    ? mediaDuration
    : Number.isFinite(duration) && duration > 0 ? duration : 0;
  activeDurationRef.current = activeDuration;

  // Créditos: los artistas de la base de datos o, si no hay, el texto de autoría.
  const credits: Credit[] =
    item.artistas && item.artistas.length > 0
      ? item.artistas.map((a) => ({ name: a.name, role: a.role, photoUrl: a.photoUrl, slug: a.slug ?? null }))
      : item.author
        ? parseCredits(item.author).map((c) => ({ ...c, photoUrl: null, slug: null }))
        : [];

  const ratio = aspectRatioOf(tools.aspect);
  const box = ratio ? boxForRatio(ratio, viewSize.w, viewSize.h) : null;
  const objectFit = ratio ? "fill" : OBJECT_FIT[tools.aspect as keyof typeof OBJECT_FIT];
  const controlsVisible = (isYT || showControls) && !locked && phase === "ready";
  const overlayBlocking = Boolean(videoError || managed.error) || showDonationPanel;

  return (
    <div
      ref={containerRef}
      className={`${styles.screen} fixed inset-0 flex items-center justify-center overflow-hidden bg-black select-none`}
      onPointerMove={(event) => { if (event.pointerType === "mouse" && !locked) revealControls(); }}
      style={{ cursor: isYT || controlsVisible ? "default" : "none" }}
    >
      {/* ── Vídeo ────────────────────────────────────────────────────────────
          Durante el cargador solo se ve el póster. Durante la intro el vídeo
          (MP4 o motor) ya está montado pero en pausa y sin sonido, para que
          descargue los primeros segundos; YouTube no se monta hasta el final. */}
      <div className="absolute inset-0">
        {phase === "loading" || (showSplash && !usesVideoElement) ? (
          <PosterArt fill style={item.style} title="" kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
        ) : usesVideoElement ? (
          <div
            className="absolute transition-[width,height] duration-300 ease-out"
            style={box ? { left: "50%", top: "50%", width: box.width, height: box.height, transform: "translate(-50%, -50%)" } : { inset: 0 }}
          >
            <video
              ref={attachVideo} src={mp4Url ?? undefined}
              className={`h-full w-full ${SUBTITLE_SIZE_CLASS[subtitlePrefs.subtitleSize]} ${SUBTITLE_BACKGROUND_CLASS[subtitlePrefs.subtitleBackground]}`}
              style={{ filter: filtersToCss(tools.filters), objectFit }}
              playsInline autoPlay={!showSplash} muted={muted || showSplash}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onCanPlay={() => { if (playingRef.current && !splashRef.current) void videoRef.current?.play().catch(() => undefined); }}
              onWaiting={handleWaiting}
              onPlaying={handlePlaying}
              onPlay={() => setPlaying(true)}
              onPause={() => { if (!videoRef.current?.ended && !splashRef.current) setPlaying(false); }}
              onError={handleVideoError}
              onProgress={() => {
                const vid = videoRef.current;
                if (!vid || !vid.buffered.length || !vid.duration) return;
                setBuffered(vid.buffered.end(vid.buffered.length - 1) / vid.duration);
              }}
              onEnded={handlePlaybackEnded}
            >
              {subtitleProxyUrl && <track kind="subtitles" src={subtitleProxyUrl} label="Subtítulos" srcLang="es" />}
            </video>
          </div>
        ) : youtubeUrl ? (
          <YouTubeVideo url={youtubeUrl} title={item.title} onEnded={handlePlaybackEnded} onPlaying={() => { endedRef.current = false; setPlaying(true); }} />
        ) : (
          <PosterArt style={item.style} title="" kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
        )}
      </div>

      {/* Sombra arriba y abajo para leer los controles sobre cualquier imagen. */}
      {!isYT && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: "linear-gradient(to bottom, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.25) 12%, transparent 24%), linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.35) 16%, transparent 32%)",
            opacity: controlsVisible ? 1 : 0,
            zIndex: 4,
          }}
        />
      )}

      {/* Gestos: tocar, doble toque, deslizar, pellizcar, mantener pulsado. */}
      {!isYT && phase === "ready" && (
        <GestureLayer
          enabled={!locked && !overlayBlocking}
          handlers={{
            togglePlay: () => { if (sheetView) { setSheetView(null); return; } togglePlay(); },
            toggleControls: () => {
              if (sheetView) { setSheetView(null); return; }
              if (showControls) { if (hideTimer.current) clearTimeout(hideTimer.current); setShowControls(false); }
              else revealControls();
            },
            // Doble toque: se apartan los controles para que se vea el salto acumulado.
            seekBy: (d) => { seek(d); if (hideTimer.current) clearTimeout(hideTimer.current); setShowControls(false); },
            seekTo,
            getTime: () => videoRef.current?.currentTime ?? currentTimeRef.current,
            getDuration: () => activeDuration,
            brightness: tools.filters.brightness,
            setBrightness: (v) => tools.setFilter("brightness", v),
            volume, muted, canSetVolume,
            setVolume: changeVolume,
            setHoldSpeed,
            pinch: tools.pinchAspect,
            toggleFullscreen: () => { if (fullscreenSupported) toggleFullscreen(); },
          }}
        />
      )}

      {/* Ficha en pausa: se oscurece la imagen y aparece qué se está viendo. */}
      {!isYT && hasVideo && (
        <PausedInfo
          visible={!playing && phase === "ready" && !locked && !scrubbing && sheetView === null && !endScreen && !overlayBlocking}
          item={item}
          credits={credits}
        />
      )}

      {(phase === "loading" || (buffering && !showSplash)) && !videoError && !isYT && <GmaBufferingSpinner />}

      {/* Sin conexión o error del motor */}
      {(videoError || managed.error) && !isYT && (
        <div
          className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-5 overflow-y-auto bg-black/85 px-4 py-4"
          style={{ zIndex: 20 }}
          onClick={(e) => e.stopPropagation()}
        >
          <svg width={48} height={48} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.56 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" stroke="#7C7C7C" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="max-w-xs text-center text-[0.9375rem] font-semibold leading-relaxed text-white/80">
            {managed.error ?? (typeof navigator !== "undefined" && !navigator.onLine
              ? "Sin conexión. Comprueba tu internet e inténtalo de nuevo."
              : "La reproducción se ha detenido. Pulsa Reintentar.")}
          </p>
          {!managed.revoked && <button
            type="button"
            onClick={() => {
              if (bufferDebounceRef.current) { clearTimeout(bufferDebounceRef.current); bufferDebounceRef.current = null; }
              if (bufferTimeoutRef.current)  { clearTimeout(bufferTimeoutRef.current);  bufferTimeoutRef.current  = null; }
              setVideoError(false);
              setBuffering(false);
              if (managedEndpoint) { managed.retry(); setPlaying(true); return; }
              const vid = videoRef.current;
              if (vid) { vid.load(); void vid.play().catch(() => undefined); setPlaying(true); }
            }}
            className="rounded-[0.25rem] bg-[#22B16B] px-7 py-2.5 text-[0.875rem] font-bold text-gma-accent-fg transition-colors duration-150 hover:bg-[#2AC57A] active:scale-[0.97]"
          >
            Reintentar
          </button>}
        </div>
      )}

      <DonationBanner
        visible={showDonation && hasSupport}
        onClose={() => setShowDonation(false)}
        onOpenPanel={() => {
          setShowDonationPanel(true);
          if (!isYT) setPlaying(false);
          // Que la cuenta atrás no se lo lleve a otra obra mientras lee.
          setCountdownSecs(null);
        }}
      />

      {showDonationPanel && hasSupport && (
        <DonationPanel
          creator={creator ?? null}
          appUrl={process.env.NEXT_PUBLIC_APP_URL ?? ""}
          onContinue={endedRef.current && nextItem ? handlePlayNext : undefined}
          onClose={() => {
            setShowDonationPanel(false);
            if (!isYT && !endedRef.current) setPlaying(true);
          }}
        />
      )}

      {/* ── Controles ──────────────────────────────────────────────────────── */}
      <TopBar
        visible={controlsVisible || (isYT && !locked)}
        title={item.title}
        speed={effectiveRate}
        sleepLeft={tools.sleepLeft}
        sleepAtEnd={tools.sleep.kind === "end-of-video"}
        onClose={() => void handleClose()}
        pip={{ supported: pip.supported && !isYT, active: pip.active, toggle: togglePip }}
        airplay={{ supported: supportsAirPlay, open: handleAirPlay }}
        cast={{ supported: isCastAvailable && !supportsAirPlay && !isYT, open: handleCast }}
        fullscreen={{ supported: fullscreenSupported, active: isFullscreen, toggle: toggleFullscreen }}
        onFocus={revealControls}
      />

      {!isYT && (
        <>
          <Transport
            visible={controlsVisible && !scrubbing && sheetView === null}
            playing={playing}
            buffering={buffering}
            hasNext={Boolean(nextItem && nextUrl)}
            onBack={() => { seek(-SEEK_STEP); revealControls(); }}
            onForward={() => { seek(SEEK_STEP); revealControls(); }}
            onRestart={handleRestart}
            onNext={handlePlayNext}
            onToggle={togglePlay}
            onFocus={revealControls}
          />

          <BottomBar
            visible={controlsVisible}
            currentTime={currentTime}
            duration={activeDuration}
            buffered={buffered}
            showRemaining={showRemaining}
            onToggleRemaining={() => setShowRemaining((r) => !r)}
            item={item}
            videoSrc={mp4Url ?? undefined}
            spriteVttUrl={spriteVttUrl ?? undefined}
            spriteImgUrl={spriteImgUrl ?? undefined}
            marks={{ bookmarks: tools.bookmarks.map((b) => b.time), a: tools.ab.a, b: tools.ab.b }}
            onSeek={seekTo}
            onScrubbing={setScrubbing}
            onLock={lock}
            hasTracks={Boolean(subtitleProxyUrl) || managed.audioTracks.length > 1}
            tracksActive={sheetView === "tracks" || Boolean(ccTrack)}
            onTracks={() => setSheetView((v) => (v === "tracks" ? null : "tracks"))}
            loop={tools.loop}
            onLoop={tools.toggleLoop}
            volume={{ canSet: canSetVolume, value: volume, muted, onMute: () => setMuted((m) => !m), onChange: changeVolume }}
            aspectLabel={ASPECT_LABEL[tools.aspect]}
            aspectActive={tools.aspect !== "fit"}
            onAspect={tools.cycleAspect}
            moreOpen={sheetView !== null && sheetView !== "tracks"}
            onMore={() => setSheetView((v) => (v === null ? "root" : null))}
            onFocus={revealControls}
          />

          {sheetView && !locked && (
            <OptionsSheet
              view={sheetView}
              onView={setSheetView}
              onClose={() => setSheetView(null)}
              now={tools.now}
              currentTime={currentTime}
              speed={playbackSpeed} onSpeed={changeSpeed}
              sleep={tools.sleep} onSleepMinutes={tools.sleepMinutes} onSleepEndOfVideo={tools.sleepEndOfVideo} onSleepOff={tools.sleepOff}
              filters={tools.filters} onFilter={tools.setFilter} onResetFilters={tools.resetFilters}
              ab={tools.ab} onAbStep={tools.abStep} onAbClear={tools.abClear}
              bookmarks={tools.bookmarks} onAddBookmark={tools.addMark} onJump={(t) => { seekTo(t); setSheetView(null); }} onRemoveBookmark={tools.removeMark}
              hasSubtitles={Boolean(subtitleProxyUrl)} subtitlesOn={Boolean(ccTrack)} onSubtitles={(on) => setCcTrack(on ? "sub" : null)}
              subtitleDelay={tools.subtitleDelay} onSubtitleDelay={tools.setSubtitleDelay}
              audio={managed.audioTracks.map((a) => ({ id: a.id, label: a.label || a.language || "Pista", selected: a.selected }))}
              onAudio={managed.selectAudio}
              quality={managed.calidad}
              hasNext={Boolean(nextItem)} autoplayNext={autoplayNext} onAutoplayNext={setAutoplayNext}
              onLock={lock}
              credits={credits}
            />
          )}

          {locked && <LockOverlay visible={lockHint} onUnlock={unlock} onReveal={flashLockHint} />}
          <Toast message={tools.toast} />
        </>
      )}

      {nextItem && !hasSupport && !endScreen && (
        <UpNextCard
          visible={!upNextDismissed && !tools.loop && !locked && sheetView === null && !overlayBlocking
            && shouldShowUpNext(currentTime, activeDuration, lastCueEnd)}
          raised={controlsVisible}
          next={nextItem}
          onPlay={handlePlayNext}
          onDismiss={() => setUpNextDismissed(true)}
        />
      )}

      {endScreen && nextItem && (
        <EndScreen
          next={nextItem}
          secs={countdownSecs ?? 0}
          total={countdownTotal}
          running={countdownSecs !== null && countdownSecs > 0}
          onPlay={handlePlayNext}
          onStop={() => setCountdownSecs(null)}
          onReplay={replayFromEnd}
          onRate={() => {
            navigatedRef.current = true;
            setCountdownSecs(null);
            router.push(`${workPath(item)}?valorar=1`);
          }}
          onClose={() => void handleClose()}
        />
      )}

      {/* Obras sin vídeo: recordatorio de atajos. */}
      {!hasVideo && !playing && (
        <div
          className="pointer-events-none absolute bottom-36 left-1/2 -translate-x-1/2 text-center"
          style={{ animation: "fadeUp 0.5s ease both", animationDelay: "0.6s", opacity: 0 }}
        >
          <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-white/40">
            Espacio para reproducir · ← → para saltar · M silenciar
          </p>
        </div>
      )}

      {phase === "intro" && (
        <PlayerIntro
          muted={muted}
          volume={volume * 0.9}
          onComplete={() => setPhase("ready")}
        />
      )}
    </div>
  );
}
