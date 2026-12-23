import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { FIRST_YEAR } from '../layout/eraScale';
import { useEngine } from '../scene/context';
import { chapterAt, IGNITE_CHAPTERS, IGNITE_MS } from '../scene/ignite';
import { actions, useStore } from '../state/store';
import { Odometer } from './Odometer';

/** A drag that lands this close to a chapter lands on it. */
const SNAP_MS = 180;
const LAST_MS = IGNITE_CHAPTERS[IGNITE_CHAPTERS.length - 1]!.ms;
/** The far end is the last chapter, not the moment after it, which would close the tour. */
const snapped = (ms: number): number =>
  Math.min(LAST_MS, IGNITE_CHAPTERS.find((c) => Math.abs(c.ms - ms) <= SNAP_MS)?.ms ?? ms);

/** After a click with the mouse or a finger, gives the space bar back to «Pausa». */
const release = (e: MouseEvent<HTMLButtonElement>) => {
  if (e.detail > 0) e.currentTarget.blur();
};

function Tour() {
  const engine = useEngine();
  const paused = useStore((s) => s.ignitePaused);
  const [chapter, setChapter] = useState(0);
  // Read while rendering: «Pausa» takes the focus as soon as the tour is on the page.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    },
    [opener],
  );
  /** One millisecond at a time would never leave a chapter, so up and down turn the chapters too. */
  const onTrackKey = (e: KeyboardEvent) => {
    const delta = { ArrowUp: 1, PageUp: 1, ArrowDown: -1, PageDown: -1 }[e.key] as 1 | -1 | undefined;
    if (!delta) return;
    e.preventDefault();
    engine?.stepIgnite(delta);
  };
  const track = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!engine) return;
    const onFrame: Parameters<typeof engine.igniteFrames.add>[0] = (_, ms) => {
      setChapter(chapterAt(ms));
      if (track.current) track.current.value = String(ms);
      if (bar.current) bar.current.style.transform = `scaleX(${ms / IGNITE_MS})`;
    };
    engine.igniteFrames.add(onFrame);
    return () => void engine.igniteFrames.delete(onFrame);
  }, [engine]);
  const { card } = IGNITE_CHAPTERS[chapter]!;
  const last = IGNITE_CHAPTERS.length - 1;
  return (
    <div className="ignite" role="region" aria-label="Visita guiada à linhagem real">
      <div className="ignite__card" aria-live="polite">
        <Odometer year={FIRST_YEAR} live />
        <div key={card.title} className="ignite__title">
          <h2>{card.title}</h2>
          <p>{card.subtitle}</p>
        </div>
      </div>
      <div className="ignite__controls">
        <div className="ignite__steps">
          <button
            type="button"
            className="icon-button"
            aria-label="Capítulo anterior"
            title="Anterior (←)"
            aria-disabled={chapter === 0}
            onClick={(e) => { release(e); engine?.stepIgnite(-1); }}
          >
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button ignite__play"
            aria-label={paused ? 'Retomar' : 'Pausa'}
            title={paused ? 'Retomar (espaço)' : 'Pausa (espaço)'}
            autoFocus
            onClick={() => engine?.toggleIgnitePause()}
          >
            {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Capítulo seguinte"
            title="Seguinte (→)"
            aria-disabled={chapter === last}
            onClick={(e) => { release(e); engine?.stepIgnite(1); }}
          >
            <ChevronRight size={19} aria-hidden="true" />
          </button>
          <span className="ignite__count num" aria-label={`Capítulo ${chapter + 1} de ${last + 1}`}>
            {chapter + 1} / {last + 1}
          </span>
        </div>
        <div className="ignite__track">
          <span className="ignite__bar" aria-hidden="true"><span ref={bar} /></span>
          <input
            ref={track}
            type="range"
            min={0}
            max={IGNITE_MS}
            step={1}
            defaultValue={0}
            aria-label="Percurso"
            aria-valuetext={`Capítulo ${chapter + 1} de ${last + 1}: ${card.title}`}
            onKeyDown={onTrackKey}
            onChange={(e) => engine?.seekIgnite(snapped(Number(e.target.value)))}
          />
          {/* The buttons and the slider already reach every chapter from the keyboard. */}
          <span className="ignite__marks" aria-hidden="true">
            {IGNITE_CHAPTERS.map((c, i) => (
              <button
                key={c.ms}
                type="button"
                tabIndex={-1}
                title={c.card.title}
                data-passed={i <= chapter || undefined}
                style={{ left: `${(c.ms / IGNITE_MS) * 100}%` }}
                onClick={(e) => { release(e); engine?.seekIgnite(c.ms); }}
              />
            ))}
          </span>
        </div>
        <button type="button" className="button ignite__stop" onClick={actions.endIgnite}>
          <X size={16} aria-hidden="true" />
          Parar <kbd className="only-desktop">Esc</kbd>
        </button>
      </div>
    </div>
  );
}

export function IgniteOverlay() {
  return useStore((s) => s.igniting) ? <Tour /> : null;
}
