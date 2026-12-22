import { ChevronUp, Crosshair, GitFork, Orbit, Route, X } from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import { ID, isPresumedLiving, person, related, siblingsOf, neighbors, recheckedLinks, auditDate } from '../domain/graph';
import { count, longDate } from '../domain/format';
import { ancestralShares, generationCode } from '../domain/generation';
import { HOUSES } from '../domain/houses';
import { baseName, knownAs, lifespan, shortName, specimenId } from '../domain/names';
import { closestBond, findKinship } from '../domain/pathfinder';
import { royalStatus } from '../domain/royal';
import type { Person } from '../domain/schema';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { HouseMark, isPhone, Share, SourceLinks, TierPill } from './ui';

function Relations({ title, list }: { title: string; list: Person[] }) {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const shown = list.filter((p) => !verifiedOnly || p.verification !== 'heritage_context');
  if (!shown.length) return null;
  return (
    <div className="relations">
      <h4>{title}</h4>
      <ul>
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => actions.select(p.id)}>
              <HouseMark house={p.house} size={16} />
              <span>{shortName(p.id)}</span>
              <span className="num">{p.birthYear ?? '–'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Dossier() {
  const id = useStore((s) => s.selected);
  const expanded = useStore((s) => s.dossierExpanded);
  const inTree = useStore((s) => s.view === 'tree');
  const engine = useEngine();
  const drag = useRef<number | null>(null);
  if (!id) return null;

  const p = person(id);
  const house = HOUSES[p.house];
  const shares = ancestralShares(id);
  const chain = id === ID.lourenco ? null : findKinship(ID.lourenco, id);
  const bond = id === ID.lourenco ? null : closestBond(ID.lourenco, id);
  const royal = royalStatus(id);
  const rechecked = neighbors(id).some((n) => n.relation === 'parent' && recheckedLinks.has(n.link.id));
  const alias = knownAs(id);
  const title = baseName(p.name);
  const epithet = p.name.includes(',') ? p.name.slice(p.name.indexOf(',') + 1).trim() : null;

  // Over the Árvore a half-open sheet would cover the stepper, so there it is open or closed.
  const collapse = () => (inTree && isPhone() ? actions.select(null) : useStore.setState({ dossierExpanded: false }));
  const toggle = () => (expanded ? collapse() : useStore.setState({ dossierExpanded: true }));
  const onDown = (e: PointerEvent) => {
    drag.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onUp = (e: PointerEvent) => {
    if (drag.current === null) return;
    const dy = e.clientY - drag.current;
    drag.current = null;
    if (dy < -24) useStore.setState({ dossierExpanded: true });
    else if (dy > 24) {
      if (expanded) collapse();
      else actions.select(null);
    } else if (!(e.target as Element).closest('[data-close]')) toggle();
  };

  return (
    <aside className="dossier panel" data-expanded={expanded || undefined} aria-label={`Ficha: ${title}`}>
      <div className="sheet-handle only-mobile" onPointerDown={onDown} onPointerUp={onUp} aria-hidden="true">
        <i />
      </div>
      <header className="dossier__head">
        <div className="dossier__code">
          <HouseMark house={p.house} />
          <span>
            ID: {specimenId(id)} · {generationCode(id)}
          </span>
        </div>
        <h2>{title}</h2>
        <p className="dossier__sub">
          {epithet && <span>{epithet}</span>}
          {alias && alias !== title && <span>{alias}</span>}
          <span className="num">{lifespan(id)}</span>
        </p>
        <button type="button" className="icon-button dossier__close" onClick={() => actions.select(null)} aria-label="Fechar ficha">
          <X size={18} aria-hidden="true" />
        </button>
        <button type="button" className="dossier__more only-mobile" onClick={toggle} aria-expanded={expanded}>
          {expanded ? 'Mostrar menos' : 'Abrir ficha'}
          <ChevronUp size={16} aria-hidden="true" />
        </button>
      </header>

      <div className="dossier__body" tabIndex={0}>
        <div className="dossier__pills">
          <TierPill tier={p.verification} />
          {rechecked && (
            <span className="chip" title={`Filiação confrontada com a ficha pública do Geneall em ${longDate(auditDate)}`}>
              Filiação auditada em {longDate(auditDate)}
            </span>
          )}
        </div>
        <p className="dossier__role">{p.role}</p>

        {(shares.length > 0 || bond) && (
          <dl className="facts">
            {bond && (
              <div>
                <dt>Em relação a Lourenço</dt>
                <dd className="serif">{bond.term}</dd>
              </div>
            )}
            {shares.map((s) => (
              <div key={s.descendant}>
                <dt>ADN esperado · {s.descendant}</dt>
                <dd className="num"><Share value={s.label} /></dd>
                <dd className="facts__note">{count(s.generations, 'geração', 'gerações')}</dd>
              </div>
            ))}
          </dl>
        )}
        {shares.some((s) => s.generations > 9) && (
          <p className="hint">
            É uma fração da árvore genealógica, não uma medição. O ADN transmite-se em grandes segmentos, pelo que um antepassado tão distante muito provavelmente não deixou nenhum.
          </p>
        )}

        <p className="dossier__bio">{p.bio}</p>
        {royal === 'claimed' && (
          <p className="notice">
            Os dados de origem assinalam aqui ascendência real, mas esta base de dados não contém uma cadeia que a demonstre. Por isso não se desenha coroa.
          </p>
        )}
        {p.verification === 'heritage_context' && (
          <p className="notice">Apenas contexto. A ligação tracejada não prova filiação direta.</p>
        )}

        <Relations title="Pais" list={related(id, 'parent')} />
        <Relations title="Cônjuge" list={related(id, 'spouse')} />
        <Relations title="Filhos" list={related(id, 'child')} />
        <Relations title="Irmãos" list={siblingsOf(id)} />
        <Relations title="Contexto histórico" list={related(id, 'heritage')} />

        <section className="dossier__section">
          <h3>Fontes</h3>
          <SourceLinks person={p} />
        </section>

        {chain && (
          <section className="dossier__section">
            <h3>Integridade da cadeia desde Lourenço</h3>
            <p className="audit" data-ok={chain.audit.gaps === 0 || undefined}>{chain.audit.summary}</p>
          </section>
        )}

        <dl className="record">
          <div><dt>Casa</dt><dd>{house.name}</dd></div>
          <div><dt>Lugar</dt><dd>{p.location}</dd></div>
          {isPresumedLiving(p) && <div><dt>Privacidade</dt><dd>Presumivelmente viva. Só se mostram anos.</dd></div>}
        </dl>
      </div>

      <footer className="dossier__foot">
        <button
          type="button"
          className="button"
          onClick={() => (id === ID.lourenco ? actions.openPath(ID.lourenco, null) : actions.openPath(ID.lourenco, id))}
        >
          <Route size={16} aria-hidden="true" />
          {id === ID.lourenco ? 'Traçar um caminho' : 'Traçar até Lourenço'}
        </button>
        {inTree ? (
          <button type="button" className="button" onClick={() => actions.showInAstrolabe(id)}>
            <Orbit size={16} aria-hidden="true" />
            Ver no Astrolábio
          </button>
        ) : (
          <>
            <button type="button" className="button" onClick={() => actions.showInTree(id)}>
              <GitFork size={16} aria-hidden="true" />
              Ver na Árvore
            </button>
            <button type="button" className="icon-button only-desktop" aria-label="Centrar na malha" title="Centrar na malha" onClick={() => engine?.focusOn(id)}>
              <Crosshair size={18} aria-hidden="true" />
            </button>
          </>
        )}
      </footer>
    </aside>
  );
}
