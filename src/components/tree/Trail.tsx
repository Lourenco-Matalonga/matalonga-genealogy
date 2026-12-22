import { ChevronRight } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { depthsFromLourenco, generationCode } from '../../domain/generation';
import { ID } from '../../domain/graph';
import { DEEPEST_GENERATION } from '../../domain/lineages';
import { givenName } from '../../domain/names';
import { closestBond } from '../../domain/pathfinder';
import { actions, useStore } from '../../state/store';

/** Longer trails keep Lourenço and the last three people. */
const FULL_LENGTH = 5;
const TAIL = 3;

/** "36.º avô (37 gerações) · G37 / 37" */
function standing(id: string): string {
  const code = depthsFromLourenco.has(id) && id !== ID.lourenco ? `${generationCode(id)} / ${DEEPEST_GENERATION}` : generationCode(id);
  const term = id === ID.lourenco ? 'ponto de partida' : `${closestBond(ID.lourenco, id)!.term} de Lourenço`;
  return `${term} · ${code}`;
}

export function Trail() {
  const trail = useStore((s) => s.trail);
  const focus = useStore((s) => s.focus);
  const [whole, setWhole] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const short = trail.length > FULL_LENGTH && !whole;
  useEffect(() => {
    if (trail.length <= FULL_LENGTH) setWhole(false);
    const toEnd = () => list.current?.scrollTo({ left: list.current.scrollWidth });
    toEnd();
    // Names grow when the serif arrives.
    void document.fonts.ready.then(toEnd);
  }, [trail, whole]);
  const shown = short ? [trail[0]!, ...trail.slice(-TAIL)] : trail;
  return (
    <nav className="trail-bar" aria-label="Percurso desde Lourenço">
      <ol ref={list}>
        {shown.map((id, i) => (
          <Fragment key={id}>
            {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
            {short && i === 1 && (
              <>
                <li>
                  <button type="button" onClick={() => setWhole(true)} aria-label={`Mostrar mais ${trail.length - TAIL - 1} pessoas`}>
                    …(+{trail.length - TAIL - 1})
                  </button>
                </li>
                <ChevronRight size={14} aria-hidden="true" />
              </>
            )}
            <li>
              <button type="button" aria-current={id === focus || undefined} onClick={() => actions.focusPerson(id)}>
                {givenName(id)}
              </button>
            </li>
          </Fragment>
        ))}
      </ol>
      <p>{standing(focus)}</p>
    </nav>
  );
}
