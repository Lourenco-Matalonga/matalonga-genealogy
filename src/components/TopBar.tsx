import { Orbit, Pause, Play, Route, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { verifiedPeopleCount } from '../domain/provenance';
import { people } from '../domain/graph';
import { FIRST_YEAR, LAST_YEAR } from '../layout/eraScale';
import { actions, useStore, VIEWS, type View } from '../state/store';

const VIEW_LABEL: Record<View, string> = {
  astrolabe: 'Astrolábio',
  chronos: 'Cronologia',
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
          {shown} pessoas<span className="only-desktop"> · {FIRST_YEAR}–{LAST_YEAR}</span>
        </span>
      </div>

      <nav className="segmented only-desktop" aria-label="Vistas">
        {VIEWS.map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => actions.setView(v)}>
            {VIEW_LABEL[v]}
          </button>
        ))}
      </nav>

      <div className="topbar__tools">
        <button type="button" className="search-trigger" onClick={() => actions.setSearch(true)} aria-label="Pesquisar pessoas">
          <Search size={16} aria-hidden="true" />
          <span className="only-desktop">Pesquisar</span>
          <kbd className="only-desktop">⌘K</kbd>
        </button>
        <button
          type="button"
          className="toggle toggle--verified"
          aria-label="Apenas verificados"
          aria-pressed={verifiedOnly}
          onClick={actions.toggleVerified}
          title="Apenas verificados: ocultar as duas entradas de contexto histórico (V)"
        >
          <ShieldCheck size={16} aria-hidden="true" />
          <span className="only-desktop">Verificados</span>
        </button>
        <button
          type="button"
          className="toggle toggle--motion"
          aria-label={motion ? 'Movimento ligado. Mudar para calmo' : 'Modo calmo ligado. Retomar movimento'}
          title={motion ? 'Parar o movimento (M)' : 'Retomar o movimento (M)'}
          onClick={actions.toggleMotion}
        >
          {motion ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          <span className="only-desktop">{motion ? 'Movimento' : 'Calmo'}</span>
        </button>
        <button
          type="button"
          className="toggle only-desktop"
          aria-pressed={pathOpen}
          onClick={() => (pathOpen ? actions.closePath() : actions.openPath())}
        >
          <Route size={16} aria-hidden="true" />
          Traçador
        </button>
        <button type="button" className="ignite-button only-desktop" onClick={actions.ignite} title="Acender a linhagem real (I)">
          <Sparkles size={16} aria-hidden="true" />
          Acender
        </button>
      </div>
    </header>
  );
}
