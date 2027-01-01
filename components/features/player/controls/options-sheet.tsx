"use client";

/**
 * Menú «Más» del reproductor y sus paneles: velocidad, temporizador, filtros de imagen, repetición A-B, marcadores,
 * pistas de audio y subtítulos (con retraso), calidad, créditos y atajos. Todo lo que aparece funciona: lo que la obra
 * o el navegador no permiten no se muestra.
 */
import Link from "next/link";
import {
  ChoiceRow, MenuRow, Note, RangeRow, SectionLabel, Segmented, Sheet, ToggleRow,
} from "./glass";
import {
  IconAudio, IconAutoplay, IconBookmark, IconFilters, IconInfo, IconKeyboard, IconLock, IconLoopAB, IconMinus,
  IconMoon, IconPlus, IconQuality, IconSpeed, IconSubtitles, IconTrash,
} from "./player-icons";
import {
  FILTER_LIMITS, SLEEP_MINUTES, SPEED_MAX, SPEED_MIN, SPEED_PRESETS, SPEED_STEP, SUBTITLE_DELAY_STEP,
  formatClock, formatDelay, formatSpeed, isDefaultFilters, sleepRemainingSecs,
  type AbLoop, type Bookmark, type SleepTimer, type VideoFilters,
} from "@/lib/player/playback-tools";

export type SheetView =
  | "root" | "speed" | "sleep" | "filters" | "ab" | "bookmarks" | "tracks" | "quality" | "credits" | "shortcuts";

export interface Credit { name: string; role: string; photoUrl: string | null; slug?: string | null }
export interface AudioChoice { id: string; label: string; selected: boolean }
export interface QualityState { niveles: number[]; preferencia: "auto" | number; setPreferencia: (v: "auto" | number) => void; esperando: boolean }

export interface OptionsSheetProps {
  view: SheetView;
  onView: (v: SheetView) => void;
  onClose: () => void;
  now: number;
  currentTime: number;
  speed: number; onSpeed: (s: number) => void;
  sleep: SleepTimer; onSleepMinutes: (m: number) => void; onSleepEndOfVideo: () => void; onSleepOff: () => void;
  filters: VideoFilters; onFilter: (key: keyof VideoFilters, v: number) => void; onResetFilters: () => void;
  ab: AbLoop; onAbStep: () => void; onAbClear: () => void;
  bookmarks: Bookmark[]; onAddBookmark: () => void; onJump: (t: number) => void; onRemoveBookmark: (id: string) => void;
  hasSubtitles: boolean; subtitlesOn: boolean; onSubtitles: (on: boolean) => void;
  subtitleDelay: number; onSubtitleDelay: (d: number) => void;
  audio: AudioChoice[]; onAudio: (id: string) => void;
  quality: QualityState;
  hasNext: boolean; autoplayNext: boolean; onAutoplayNext: (v: boolean) => void;
  onLock: () => void;
  credits: Credit[];
}

const TITLES: Record<SheetView, string> = {
  root: "Opciones de reproducción", speed: "Velocidad", sleep: "Temporizador", filters: "Imagen",
  ab: "Repetición A-B", bookmarks: "Marcadores", tracks: "Audio y subtítulos", quality: "Calidad",
  credits: "Créditos", shortcuts: "Atajos de teclado",
};

export function OptionsSheet(p: OptionsSheetProps) {
  const back = p.view === "root" ? undefined : () => p.onView("root");
  return (
    <Sheet title={TITLES[p.view]} onClose={p.onClose} onBack={back} labelledBy="player-sheet-title">
      {p.view === "root" && <RootView {...p} />}
      {p.view === "speed" && <SpeedView {...p} />}
      {p.view === "sleep" && <SleepView {...p} />}
      {p.view === "filters" && <FiltersView {...p} />}
      {p.view === "ab" && <AbView {...p} />}
      {p.view === "bookmarks" && <BookmarksView {...p} />}
      {p.view === "tracks" && <TracksView {...p} />}
      {p.view === "quality" && <QualityView {...p} />}
      {p.view === "credits" && <CreditsView {...p} />}
      {p.view === "shortcuts" && <ShortcutsView />}
    </Sheet>
  );
}

function sleepSummary(sleep: SleepTimer, now: number): string {
  if (sleep.kind === "end-of-video") return "Al terminar";
  const left = sleepRemainingSecs(sleep, now);
  return left === null ? "No" : formatClock(left);
}

function RootView(p: OptionsSheetProps) {
  const abValue = p.ab.a === null ? "No" : p.ab.b === null ? "A fijado" : `${formatClock(p.ab.a)}–${formatClock(p.ab.b)}`;
  return (
    <div role="menu" aria-label="Opciones">
      <MenuRow icon={<IconSpeed />} label="Velocidad" value={formatSpeed(p.speed)} active={p.speed !== 1} onClick={() => p.onView("speed")} />
      <MenuRow icon={<IconSubtitles />} label="Audio y subtítulos" value={p.subtitlesOn ? "Subtítulos" : undefined} active={p.subtitlesOn} onClick={() => p.onView("tracks")} />
      {p.quality.niveles.length > 1 && (
        <MenuRow icon={<IconQuality />} label="Calidad" value={p.quality.preferencia === "auto" ? "Automática" : `${p.quality.preferencia}p`} onClick={() => p.onView("quality")} />
      )}
      <MenuRow icon={<IconMoon />} label="Temporizador" value={sleepSummary(p.sleep, p.now)} active={p.sleep.kind !== "off"} onClick={() => p.onView("sleep")} />
      <MenuRow icon={<IconFilters />} label="Imagen" value={isDefaultFilters(p.filters) ? "Original" : "Ajustada"} active={!isDefaultFilters(p.filters)} onClick={() => p.onView("filters")} />
      <MenuRow icon={<IconLoopAB />} label="Repetición A-B" value={abValue} active={p.ab.a !== null} onClick={() => p.onView("ab")} />
      <MenuRow icon={<IconBookmark />} label="Marcadores" value={p.bookmarks.length ? String(p.bookmarks.length) : undefined} onClick={() => p.onView("bookmarks")} />
      <MenuRow icon={<IconLock />} label="Bloquear controles" chevron={false} onClick={p.onLock} />
      {p.hasNext && <ToggleRow icon={<IconAutoplay />} label="Siguiente automáticamente" checked={p.autoplayNext} onChange={p.onAutoplayNext} />}
      {p.credits.length > 0 && <MenuRow icon={<IconInfo />} label="Créditos" onClick={() => p.onView("credits")} />}
      <MenuRow icon={<IconKeyboard />} label="Atajos de teclado" onClick={() => p.onView("shortcuts")} />
    </div>
  );
}

function SpeedView(p: OptionsSheetProps) {
  return (
    <>
      <div className="flex items-center justify-center gap-3 py-3">
        <button type="button" aria-label="Más lento" onClick={() => p.onSpeed(p.speed - 0.25)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/16 disabled:opacity-30" disabled={p.speed <= SPEED_MIN}>
          <IconMinus size={18} />
        </button>
        <span className="min-w-[5.5rem] text-center text-[1.75rem] font-semibold tabular-nums text-white" aria-live="polite">{formatSpeed(p.speed)}</span>
        <button type="button" aria-label="Más rápido" onClick={() => p.onSpeed(p.speed + 0.25)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/16 disabled:opacity-30" disabled={p.speed >= SPEED_MAX}>
          <IconPlus size={18} />
        </button>
      </div>
      <RangeRow label="Ajuste fino" value={p.speed} display={formatSpeed(p.speed)} min={SPEED_MIN} max={SPEED_MAX} step={SPEED_STEP}
        onChange={p.onSpeed} onReset={p.speed !== 1 ? () => p.onSpeed(1) : undefined} />
      <Segmented label="Velocidades habituales" options={SPEED_PRESETS} value={SPEED_PRESETS.find((s) => s === p.speed) ?? (-1 as never)} onChange={p.onSpeed} format={formatSpeed} />
      <Note>Mantén pulsado el vídeo para verlo a 2× mientras no sueltes.</Note>
    </>
  );
}

function SleepView(p: OptionsSheetProps) {
  const left = sleepRemainingSecs(p.sleep, p.now);
  return (
    <div role="menu" aria-label="Temporizador">
      {left !== null && <Note>El vídeo se pausará dentro de <strong className="text-white">{formatClock(left)}</strong>.</Note>}
      <ChoiceRow label="Desactivado" selected={p.sleep.kind === "off"} onClick={p.onSleepOff} />
      {SLEEP_MINUTES.map((m) => (
        <ChoiceRow key={m} label={`${m} minutos`} selected={false} onClick={() => p.onSleepMinutes(m)} />
      ))}
      <ChoiceRow label="Al terminar este vídeo" selected={p.sleep.kind === "end-of-video"} onClick={p.onSleepEndOfVideo} />
    </div>
  );
}

function FiltersView(p: OptionsSheetProps) {
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  return (
    <>
      <RangeRow label="Brillo" value={p.filters.brightness} display={pct(p.filters.brightness)} {...FILTER_LIMITS.brightness} onChange={(v) => p.onFilter("brightness", v)} />
      <RangeRow label="Contraste" value={p.filters.contrast} display={pct(p.filters.contrast)} {...FILTER_LIMITS.contrast} onChange={(v) => p.onFilter("contrast", v)} />
      <RangeRow label="Saturación" value={p.filters.saturation} display={pct(p.filters.saturation)} {...FILTER_LIMITS.saturation} onChange={(v) => p.onFilter("saturation", v)} />
      <RangeRow label="Tono" value={p.filters.hue} display={`${p.filters.hue}°`} {...FILTER_LIMITS.hue} onChange={(v) => p.onFilter("hue", v)} />
      <div className="px-3 pb-2 pt-1">
        <button type="button" disabled={isDefaultFilters(p.filters)} onClick={p.onResetFilters}
          className="h-11 w-full rounded-2xl bg-white/10 text-[0.875rem] font-semibold text-white hover:bg-white/16 disabled:opacity-35">
          Volver a la imagen original
        </button>
      </div>
      <Note>Solo cambia cómo lo ves tú en este dispositivo. En el móvil también puedes deslizar hacia arriba o abajo en la mitad izquierda para el brillo.</Note>
    </>
  );
}

function AbView(p: OptionsSheetProps) {
  const label = p.ab.a === null ? "Fijar el inicio (A) aquí" : p.ab.b === null ? "Fijar el final (B) aquí" : "Quitar la repetición";
  return (
    <>
      <div className="grid grid-cols-2 gap-2 px-3 py-3">
        {(["a", "b"] as const).map((k) => (
          <div key={k} className="rounded-2xl bg-white/6 px-3 py-3 text-center">
            <p className="text-[0.75rem] font-semibold text-white/45">{k === "a" ? "Inicio A" : "Final B"}</p>
            <p className="mt-1 text-[1.25rem] font-semibold tabular-nums text-white">{p.ab[k] === null ? "—" : formatClock(p.ab[k]!)}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 px-3 pb-2">
        <button type="button" onClick={p.onAbStep}
          className="h-11 w-full rounded-2xl bg-[#22B16B] text-[0.875rem] font-semibold text-[#03130b] hover:bg-[#2AC57A]">
          {label} {p.ab.b === null && <span className="font-normal opacity-70">· {formatClock(p.currentTime)}</span>}
        </button>
        {p.ab.a !== null && p.ab.b === null && (
          <button type="button" onClick={p.onAbClear} className="h-11 w-full rounded-2xl bg-white/10 text-[0.875rem] font-semibold text-white hover:bg-white/16">
            Cancelar
          </button>
        )}
      </div>
      <Note>El tramo entre A y B se repite hasta que lo quites. También con la tecla A.</Note>
    </>
  );
}

function BookmarksView(p: OptionsSheetProps) {
  return (
    <>
      <div className="px-3 py-2">
        <button type="button" onClick={p.onAddBookmark}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#22B16B] text-[0.875rem] font-semibold text-[#03130b] hover:bg-[#2AC57A]">
          <IconPlus size={18} /> Añadir en {formatClock(p.currentTime)}
        </button>
      </div>
      {p.bookmarks.length === 0 ? (
        <Note>Aún no hay marcadores. Se guardan en este dispositivo para esta obra. También con la tecla B.</Note>
      ) : (
        <ul className="py-1">
          {p.bookmarks.map((b) => (
            <li key={b.id} className="flex items-center gap-1">
              <button type="button" onClick={() => p.onJump(b.time)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 text-left hover:bg-white/8">
                <IconBookmark size={18} className="shrink-0 text-[#2fd884]" />
                <span className="min-w-0 flex-1 truncate text-[0.9063rem] text-white">{formatClock(b.time)}</span>
                <span className="text-[0.8125rem] text-white/40">Ir</span>
              </button>
              <button type="button" aria-label={`Borrar marcador en ${formatClock(b.time)}`} onClick={() => p.onRemoveBookmark(b.id)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                <IconTrash size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TracksView(p: OptionsSheetProps) {
  return (
    <div role="menu" aria-label="Audio y subtítulos">
      <SectionLabel>Subtítulos</SectionLabel>
      {p.hasSubtitles ? (
        <>
          <ChoiceRow label="Desactivados" selected={!p.subtitlesOn} onClick={() => p.onSubtitles(false)} />
          <ChoiceRow label="Español" selected={p.subtitlesOn} onClick={() => p.onSubtitles(true)} />
          {p.subtitlesOn && (
            <div className="mx-1 mt-1 rounded-2xl bg-white/5 px-2 py-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[0.875rem] text-white/80">Retraso</span>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Adelantar subtítulos" onClick={() => p.onSubtitleDelay(p.subtitleDelay - SUBTITLE_DELAY_STEP)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/16"><IconMinus size={16} /></button>
                  <span className="min-w-[6.5rem] text-center text-[0.875rem] font-semibold tabular-nums text-white" aria-live="polite">{formatDelay(p.subtitleDelay)}</span>
                  <button type="button" aria-label="Retrasar subtítulos" onClick={() => p.onSubtitleDelay(p.subtitleDelay + SUBTITLE_DELAY_STEP)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/16"><IconPlus size={16} /></button>
                </div>
              </div>
              {p.subtitleDelay !== 0 && (
                <button type="button" onClick={() => p.onSubtitleDelay(0)} className="mt-1 w-full rounded-xl py-1.5 text-[0.8125rem] text-white/55 hover:bg-white/8 hover:text-white">
                  Quitar el retraso
                </button>
              )}
            </div>
          )}
          <Note>El tamaño y el fondo de los subtítulos se cambian en <Link href="/configuracion" className="text-[#2fd884] underline underline-offset-2">Configuración</Link>.</Note>
        </>
      ) : (
        <Note>Esta obra no tiene subtítulos.</Note>
      )}
      <SectionLabel>Audio</SectionLabel>
      {p.audio.length > 1 ? (
        p.audio.map((a) => <ChoiceRow key={a.id} label={a.label} selected={a.selected} onClick={() => p.onAudio(a.id)} />)
      ) : (
        <div className="flex min-h-11 items-center gap-3 px-3 text-[0.9063rem] text-white/75">
          <IconAudio size={18} className="text-white/45" /> Pista original
        </div>
      )}
    </div>
  );
}

function QualityView(p: OptionsSheetProps) {
  const options: Array<"auto" | number> = ["auto", ...[...p.quality.niveles].reverse()];
  return (
    <div role="menu" aria-label="Calidad">
      {options.map((o) => (
        <ChoiceRow key={String(o)} label={o === "auto" ? "Automática" : `${o}p`} detail={o === "auto" ? "Recomendada" : undefined}
          selected={p.quality.preferencia === o} onClick={() => p.quality.setPreferencia(o)} />
      ))}
      {p.quality.esperando && (
        <p role="status" className="px-3 py-2 text-[0.8125rem] leading-snug text-[#E8B84B]">Alta calidad ocupada: te subimos en cuanto haya hueco.</p>
      )}
    </div>
  );
}

function CreditsView(p: OptionsSheetProps) {
  return (
    <ul className="py-1">
      {p.credits.map((c) => {
        const body = (
          <>
            {c.photoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={c.photoUrl} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full object-cover" />
              : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-[0.875rem] font-bold text-white">{(c.name[0] ?? "?").toUpperCase()}</span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.9063rem] text-white">{c.name}</span>
              {c.role && <span className="block truncate text-[0.8125rem] text-white/45">{c.role}</span>}
            </span>
          </>
        );
        return (
          <li key={`${c.name}-${c.role}`}>
            {c.slug
              ? <Link href={`/creadores/${c.slug}`} className="flex min-h-14 items-center gap-3 rounded-2xl px-3 hover:bg-white/8">{body}</Link>
              : <div className="flex min-h-14 items-center gap-3 px-3">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

const SHORTCUTS: Array<[string, string]> = [
  ["Espacio o K", "Reproducir o pausar"], ["J / L", "Retroceder o avanzar 10 s"], ["← / →", "Retroceder o avanzar 5 s"],
  ["↑ / ↓", "Subir o bajar el volumen"], ["M", "Silenciar"], ["F", "Pantalla completa"], ["C", "Subtítulos"],
  ["[ / ]", "Más lento o más rápido"], ["=", "Velocidad normal"], ["A", "Repetición A-B"], ["B", "Añadir marcador"],
  ["0–9", "Ir al 0 %, 10 % … 90 %"], ["Esc", "Cerrar menús"],
];

function ShortcutsView() {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-3 py-2">
      {SHORTCUTS.map(([k, v]) => (
        <div key={k} className="contents">
          <dt><kbd className="rounded-md bg-white/10 px-2 py-0.5 text-[0.8125rem] font-semibold text-white">{k}</kbd></dt>
          <dd className="self-center text-[0.875rem] text-white/70">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
