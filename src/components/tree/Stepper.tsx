import { ArrowDown, ArrowUp, GitBranch } from 'lucide-react';
import { isShown, parentLabel, parentsOf } from '../../domain/family';
import { givenName } from '../../domain/names';
import { royalStatus } from '../../domain/royal';
import { actions, useStore } from '../../state/store';

/** Climb and come back without the thumb leaving the bottom edge. */
export function Stepper({ onBranches }: { onBranches: () => void }) {
  const focus = useStore((s) => s.focus);
  const trail = useStore((s) => s.trail);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const parents = parentsOf(focus).filter((p) => isShown(p.person, verifiedOnly));
  return (
    <nav className="stepper" aria-label="Subir e descer na árvore">
      <button type="button" disabled={trail.length < 2} onClick={actions.stepBack}>
        <ArrowDown size={18} aria-hidden="true" />
        Voltar
      </button>
      {parents.map(({ person: p, sex }) => (
        <button
          key={p.id}
          type="button"
          className="stepper__up"
          data-royal={royalStatus(p.id) === 'recorded' || undefined}
          onClick={() => actions.focusPerson(p.id)}
        >
          <small>
            <ArrowUp size={13} aria-hidden="true" />
            {parents.length === 1 ? 'Subir' : parentLabel(sex)}
          </small>
          <span>{givenName(p.id)}</span>
        </button>
      ))}
      {parents.length === 0 && <p className="stepper__end">Fim da linha registada</p>}
      <button type="button" onClick={onBranches}>
        <GitBranch size={18} aria-hidden="true" />
        Ramos
      </button>
    </nav>
  );
}
