import { BookOpen, ChartGantt, Orbit, Route, Sparkles } from 'lucide-react';
import { actions, useStore } from '../state/store';

/** Phone navigation. */
export function Dock() {
  const view = useStore((s) => s.view);
  const pathOpen = useStore((s) => s.pathOpen);
  const igniting = useStore((s) => s.igniting);
  const go = (v: 'astrolabe' | 'chronos' | 'atlas') => () => {
    if (pathOpen) actions.closePath();
    actions.setView(v);
  };
  const items = [
    { label: 'Astrolabe', Icon: Orbit, on: view === 'astrolabe' && !pathOpen && !igniting, act: go('astrolabe') },
    { label: 'Chronos', Icon: ChartGantt, on: view === 'chronos' && !pathOpen, act: go('chronos') },
    { label: 'Atlas', Icon: BookOpen, on: view === 'atlas', act: go('atlas') },
    { label: 'Pathfinder', Icon: Route, on: pathOpen, act: () => (pathOpen ? actions.closePath() : actions.openPath()) },
    { label: 'Ignite', Icon: Sparkles, on: igniting, act: actions.ignite },
  ];
  return (
    <nav className="dock" aria-label="Main">
      {items.map(({ label, Icon, on, act }) => (
        <button key={label} type="button" aria-pressed={on} onClick={act} data-ignite={label === 'Ignite' || undefined}>
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
