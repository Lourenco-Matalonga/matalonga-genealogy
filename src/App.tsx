import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { Chronos } from './components/Chronos';
import { Dock } from './components/Dock';
import { Dossier } from './components/Dossier';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GraphCanvas } from './components/GraphCanvas';
import { HouseLegend } from './components/HouseLegend';
import { HouseStrip } from './components/HouseStrip';
import { Hud } from './components/Hud';
import { IgniteOverlay } from './components/IgniteOverlay';
import { Pathfinder } from './components/Pathfinder';
import { SearchPalette } from './components/SearchPalette';
import { SkyCanvas } from './components/SkyCanvas';
import { TopBar } from './components/TopBar';
import { related, siblingsOf } from './domain/graph';
import { shortName } from './domain/names';
import { isVerified } from './domain/provenance';
import { EngineContext } from './scene/context';
import { SceneEngine } from './scene/engine';
import { actions, useStore } from './state/store';

/** The largest page, with the map, the audit and the GEDCOM writer: fetched once the mesh is up, or when first opened. */
let ReadyAtlas: ComponentType | null = null;
const loadAtlas = () =>
  import('./components/Atlas').then((m) => {
    ReadyAtlas = m.Atlas;
    return { default: m.Atlas };
  });
const LazyAtlas = lazy(loadAtlas);
/** A lazy component shows its fallback for a moment even when its code is here, so code that is here is used directly. */
function Atlas() {
  const [Page] = useState<ComponentType>(() => ReadyAtlas ?? LazyAtlas);
  return <Page />;
}
const ATLAS_PRELOAD_MS = 1500;

/** Offline, or a new version replaced the file this page would load. Only a reload asks for it again; the mesh still works. */
const AtlasFailed = () => (
  <div className="atlas-status" role="alert">
    <h1>O Atlas não abriu</h1>
    <p>Pode ter perdido a ligação ou haver uma versão nova do site.</p>
    <button type="button" className="button" onClick={() => window.location.reload()}>Recarregar</button>
  </div>
);

/** Up: parents. Down: children. Left and right: siblings, then spouse. */
function walk(key: string): boolean {
  const { selected, verifiedOnly } = useStore.getState();
  if (!selected) return false;
  const lateral = [...siblingsOf(selected, verifiedOnly), ...related(selected, 'spouse')];
  const options = {
    ArrowUp: related(selected, 'parent', verifiedOnly),
    ArrowDown: related(selected, 'child', verifiedOnly),
    ArrowRight: lateral,
    ArrowLeft: [...lateral].reverse(),
  }[key]?.filter((p) => !verifiedOnly || isVerified(p.verification));
  const next = options?.[0];
  if (next) actions.select(next.id);
  return options !== undefined;
}

const ZOOM_STEP = 1.35;
const PAN_STEP = 110;

/** Keys that move the camera over the mesh. */
function moveCamera(key: string, engine: SceneEngine, inPanel: boolean): boolean {
  const { view, selected, igniting } = useStore.getState();
  if (view === 'atlas' || igniting) return false;
  const zoom = () => engine.zoomBy(ZOOM_STEP);
  const unzoom = () => engine.zoomBy(1 / ZOOM_STEP);
  const command: Record<string, () => void> = {
    '+': zoom,
    '=': zoom,
    '-': unzoom,
    _: unzoom,
    '0': () => engine.recenter(),
    f: () => {
      // A house or a selection would leave the rest too faint to see.
      actions.clearFilter();
      engine.fitAll();
    },
    ...(selected === null && !inPanel
      ? {
          arrowleft: () => engine.panBy(-PAN_STEP, 0),
          arrowright: () => engine.panBy(PAN_STEP, 0),
          arrowup: () => engine.panBy(0, -PAN_STEP),
          arrowdown: () => engine.panBy(0, PAN_STEP),
        }
      : {}),
  };
  const run = command[key.toLowerCase()];
  run?.();
  return run !== undefined;
}

/** During «Acender»: the space bar pauses, and left and right turn the chapters. */
function leadTour(e: KeyboardEvent, engine: SceneEngine): boolean {
  if (!useStore.getState().igniting) return false;
  if (e.key === 'ArrowLeft') engine.stepIgnite(-1);
  else if (e.key === 'ArrowRight') engine.stepIgnite(1);
  // On a button of the tour, the space bar presses that button.
  else if (e.key === ' ' && !(e.target as Element).closest?.('.ignite button')) {
    if (!e.repeat) engine.toggleIgnitePause();
  } else return false;
  return true;
}

function useKeyboard(engine: SceneEngine | null) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        return actions.setSearch(!useStore.getState().searchOpen);
      }
      if (e.key === 'Escape') {
        // The palette dialog closes itself.
        if (!useStore.getState().searchOpen) actions.dismiss();
        return;
      }
      const typing = (e.target as Element).closest?.('input:not([type="range"]), textarea, select, [contenteditable], [role="dialog"]');
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const inScrollablePanel = (e.target as Element).closest?.('.dossier, .atlas, .feed, .pathfinder');
      if (engine && leadTour(e, engine)) return e.preventDefault();
      if (!inScrollablePanel && walk(e.key)) return e.preventDefault();
      if (engine && moveCamera(e.key, engine, !!inScrollablePanel)) return e.preventDefault();
      const command: Record<string, () => void> = {
        '/': () => actions.setSearch(true),
        '1': () => actions.setView('astrolabe'),
        '2': () => actions.setView('chronos'),
        '3': () => actions.setView('atlas'),
        p: () => (useStore.getState().pathOpen ? actions.closePath() : actions.openPath()),
        i: actions.ignite,
        v: actions.toggleVerified,
        m: actions.toggleMotion,
      };
      const run = command[e.key.toLowerCase()];
      if (run) {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine]);
}

export function App() {
  const sky = useRef<HTMLCanvasElement>(null);
  const graph = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<SceneEngine | null>(null);
  const selected = useStore((s) => s.selected);
  const view = useStore((s) => s.view);
  const pathOpen = useStore((s) => s.pathOpen);
  const igniting = useStore((s) => s.igniting);
  const motion = useStore((s) => s.motion);
  useKeyboard(engine);
  useEffect(() => {
    if (!graph.current || !sky.current) return;
    const e = new SceneEngine(graph.current, sky.current);
    setEngine(e);
    return () => e.destroy();
  }, []);
  useEffect(() => {
    // A failure here is silent: opening the Atlas reports it.
    const timer = setTimeout(() => void loadAtlas().catch(() => undefined), ATLAS_PRELOAD_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <EngineContext value={engine}>
      <div
        className="app"
        data-view={view}
        data-selected={selected ? true : undefined}
        data-path={pathOpen || undefined}
        data-igniting={igniting || undefined}
        data-still={!motion || undefined}
      >
        <main className="stage">
          <SkyCanvas ref={sky} />
          <GraphCanvas ref={graph} />
          {view === 'atlas' && (
            <ErrorBoundary fallback={<AtlasFailed />}>
              <Suspense fallback={<div className="atlas-status" role="status"><p>A abrir o Atlas…</p></div>}>
                <Atlas />
              </Suspense>
            </ErrorBoundary>
          )}
          <Chronos />
        </main>
        <TopBar />
        <HouseStrip />
        {view !== 'atlas' && <HouseLegend />}
        <Hud />
        <Pathfinder />
        <Dossier />
        <IgniteOverlay />
        <Dock />
        <SearchPalette />
        <p className="sr-only" aria-live="polite">{selected ? `${shortName(selected)}: ficha aberta` : ''}</p>
      </div>
    </EngineContext>
  );
}
