import { useEffect, useRef, useState } from 'react';
import { Atlas } from './components/Atlas';
import { Chronos } from './components/Chronos';
import { Dock } from './components/Dock';
import { Dossier } from './components/Dossier';
import { GraphCanvas } from './components/GraphCanvas';
import { HouseStrip } from './components/HouseStrip';
import { HouseLegend } from './components/HouseLegend';
import { Hud } from './components/Hud';
import { IgniteOverlay } from './components/IgniteOverlay';
import { MoreSheet } from './components/MoreSheet';
import { Pathfinder } from './components/Pathfinder';
import { SearchPalette } from './components/SearchPalette';
import { SkyCanvas } from './components/SkyCanvas';
import { TopBar } from './components/TopBar';
import { Arvore } from './components/tree/Arvore';
import { deepestParent } from './domain/family';
import { related, siblingsOf } from './domain/graph';
import { fullName, shortName } from './domain/names';
import { isVerified } from './domain/provenance';
import { EngineContext } from './scene/context';
import { SceneEngine } from './scene/engine';
import { actions, useStore } from './state/store';

/**
 * Up: parents. Down: children. Left and right: siblings, then spouse. The Árvore climbs the longest
 * line and comes down the way the reader went up.
 */
function walk(key: string): boolean {
  const { selected, verifiedOnly, view, focus, trail } = useStore.getState();
  const inTree = view === 'tree';
  const from = inTree ? focus : selected;
  if (!from) return false;
  const lateral = [...siblingsOf(from), ...related(from, 'spouse')];
  const up = inTree ? deepestParent(from) : undefined;
  const children = related(from, 'child');
  const options = {
    ArrowUp: up ? [up] : related(from, 'parent'),
    ArrowDown: inTree ? children.toSorted((a, b) => Number(trail.includes(b.id)) - Number(trail.includes(a.id))) : children,
    ArrowRight: lateral,
    ArrowLeft: lateral.toReversed(),
  }[key]?.filter((p) => !verifiedOnly || isVerified(p.verification));
  const next = options?.[0];
  if (next) (inTree ? actions.focusPerson : actions.select)(next.id);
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
      const typing = (e.target as Element).closest?.('input, textarea, select, [contenteditable], [role="dialog"]');
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const inScrollablePanel = (e.target as Element).closest?.('.dossier, .atlas, .feed, .pathfinder, .fio');
      if (!inScrollablePanel && walk(e.key)) return e.preventDefault();
      const command: Record<string, () => void> = {
        '/': () => actions.setSearch(true),
        '1': () => actions.setView('tree'),
        '2': () => actions.setView('astrolabe'),
        '3': () => actions.setView('chronos'),
        '4': () => actions.setView('atlas'),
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
  const focus = useStore((s) => s.focus);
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
          <Arvore />
        </main>
        <TopBar />
        <HouseStrip />
        <HouseLegend />
        <Hud />
        <Pathfinder />
        <Dossier />
        <IgniteOverlay />
        <MoreSheet />
        <Dock />
        <SearchPalette />
        <p className="sr-only" aria-live="polite">{selected ? `${shortName(selected)}: ficha aberta` : view === 'tree' ? `Árvore em ${fullName(focus)}` : ''}</p>
      </div>
    </EngineContext>
  );
}
