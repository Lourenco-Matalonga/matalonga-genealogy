import { useEffect, useRef, useState } from 'react';
import { Atlas } from './components/Atlas';
import { Chronos } from './components/Chronos';
import { Dock } from './components/Dock';
import { Dossier } from './components/Dossier';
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

/** Up: parents. Down: children. Left and right: siblings, then spouse. */
function walk(key: string): boolean {
  const { selected, verifiedOnly } = useStore.getState();
  if (!selected) return false;
  const lateral = [...siblingsOf(selected), ...related(selected, 'spouse')];
  const options = {
    ArrowUp: related(selected, 'parent'),
    ArrowDown: related(selected, 'child'),
    ArrowRight: lateral,
    ArrowLeft: [...lateral].reverse(),
  }[key]?.filter((p) => !verifiedOnly || isVerified(p.verification));
  const next = options?.[0];
  if (next) actions.select(next.id);
  return options !== undefined;
}

function useKeyboard() {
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
      if (!inScrollablePanel && walk(e.key)) return e.preventDefault();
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
  }, []);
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
  useKeyboard();
  useEffect(() => {
    if (!graph.current || !sky.current) return;
    const e = new SceneEngine(graph.current, sky.current);
    setEngine(e);
    return () => e.destroy();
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
          <Atlas />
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
