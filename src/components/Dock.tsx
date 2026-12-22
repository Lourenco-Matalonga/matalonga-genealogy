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
    { label: 'Astrolábio', Icon: Orbit, on: view === 'astrolabe' && !pathOpen && !igniting, act: go('astrolabe') },
    { label: 'Cronologia', Icon: ChartGantt, on: view === 'chronos' && !pathOpen, act: go('chronos') },
    { label: 'Atlas', Icon: BookOpen, on: view === 'atlas', act: go('atlas') },
    { label: 'Traçador', Icon: Route, on: pathOpen, act: () => (pathOpen ? actions.closePath() : actions.openPath()) },
    { label: 'Acender', Icon: Sparkles, on: igniting, act: actions.ignite },
  ];
  return (
    <nav className="dock" aria-label="Principal">
      {items.map(({ label, Icon, on, act }) => (
        <button key={label} type="button" aria-pressed={on} onClick={act} data-ignite={label === 'Acender' || undefined}>
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
