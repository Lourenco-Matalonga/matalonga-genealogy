import { person } from '../../domain/graph';
import { TIER_INFO } from '../../domain/provenance';
import { actions } from '../../state/store';
import { isPhone } from '../ui';

/** On a phone the thread covers the Árvore, so it steps aside. */
export function focusFromFio(id: string): void {
  actions.focusPerson(id);
  if (isPhone()) actions.closeFio();
}

export function RowActions({ id }: { id: string }) {
  return (
    <div className="fio__actions">
      <button type="button" className="button" onClick={() => focusFromFio(id)}>Focar na Árvore</button>
      <button type="button" className="button" onClick={() => actions.openDossier(id)}>Ver ficha</button>
      <button type="button" className="button" onClick={() => actions.showInAstrolabe(id)}>Ver no Astrolábio</button>
    </div>
  );
}

export function VerificationDot({ id }: { id: string }) {
  const tier = person(id).verification;
  return <i className={`dot dot--${tier}`} role="img" aria-label={TIER_INFO[tier].label} title={TIER_INFO[tier].label} />;
}
