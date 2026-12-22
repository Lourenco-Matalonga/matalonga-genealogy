import { Orbit, Pause, Play, Route, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { verifiedPeopleCount } from '../domain/provenance';
import { people } from '../domain/graph';
import { actions, useStore, VIEWS, type View } from '../state/store';

const VIEW_LABEL: Record<View, string> = {
  astrolabe: 'Astrolabe',
  chronos: 'Chronos',
  atlas: 'Atlas',
};

export function TopBar() {
  const view = useStore((s) => s.view);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const motion = useStore((s) => s.motion);
  const pathOpen = useStore((s) => s.pathOpen);
  const shown = verifiedOnly ? verifiedPeopleCount : people.length;
  return (
    <header className="topbar">
      <div className="topbar__brand">
        <Orbit size={20} strokeWidth={1.5} aria-hidden="true" />
        <span className="topbar__name">Matalonga</span>
        <span className="topbar__meta">
          {shown} people, 747–2025
        </span>
      </div>

      <nav className="segmented only-desktop" aria-label="Views">
        {VIEWS.map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => actions.setView(v)}>
            {VIEW_LABEL[v]}
          </button>
        ))}
      </nav>

      <div className="topbar__tools">
        <button type="button" className="search-trigger" onClick={() => actions.setSearch(true)} aria-label="Search people">
          <Search size={16} aria-hidden="true" />
          <span className="only-desktop">Search</span>
          <kbd className="only-desktop">⌘K</kbd>
        </button>
        <button
          type="button"
          className="toggle toggle--verified"
          aria-pressed={verifiedOnly}
          onClick={actions.toggleVerified}
          title="Hide the two heritage-context entries"
        >
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Verified<span className="only-desktop">&nbsp;only</span></span>
        </button>
        <button
          type="button"
          className="icon-button"
          aria-pressed={!motion}
          aria-label={motion ? 'Pause motion' : 'Resume motion'}
          title={motion ? 'Pause motion (M)' : 'Resume motion (M)'}
          onClick={actions.toggleMotion}
        >
          {motion ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="toggle only-desktop"
          aria-pressed={pathOpen}
          onClick={() => (pathOpen ? actions.closePath() : actions.openPath())}
        >
          <Route size={16} aria-hidden="true" />
          Pathfinder
        </button>
        <button type="button" className="ignite-button only-desktop" onClick={actions.ignite}>
          <Sparkles size={16} aria-hidden="true" />
          Ignite
        </button>
      </div>
    </header>
  );
}
