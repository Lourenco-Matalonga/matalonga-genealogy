import { BookOpen, ChartGantt, Ellipsis, GitFork, Orbit, type LucideIcon } from 'lucide-react';
import { actions, useStore, type View } from '../state/store';

const TABS: readonly { view: View; label: string; Icon: LucideIcon }[] = [
  { view: 'tree', label: 'Árvore', Icon: GitFork },
  { view: 'astrolabe', label: 'Astrolábio', Icon: Orbit },
  { view: 'chronos', label: 'Cronologia', Icon: ChartGantt },
  { view: 'atlas', label: 'Atlas', Icon: BookOpen },
];

/** Phone navigation. */
export function Dock() {
  const view = useStore((s) => s.view);
  const moreOpen = useStore((s) => s.moreOpen);
  const busy = useStore((s) => s.moreOpen || s.pathOpen || s.igniting);
  const go = (v: View) => () => {
    actions.closePath();
    actions.setView(v);
  };
  return (
    <nav className="dock" aria-label="Principal">
      {TABS.map(({ view: v, label, Icon }) => (
        <button key={v} type="button" aria-pressed={view === v && !busy} onClick={go(v)}>
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" aria-pressed={busy} aria-expanded={moreOpen} onClick={() => actions.setMore(!moreOpen)}>
        <Ellipsis size={20} strokeWidth={1.6} aria-hidden="true" />
        <span>Mais</span>
      </button>
    </nav>
  );
}
