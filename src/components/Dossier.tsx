import { ChevronUp, Crosshair, Route, X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { disputedNote } from '../domain/disputed';
import { ID, isPresumedLiving, person, related, siblingsOf, neighbors, recheckedLinks, auditDate } from '../domain/graph';
import { count, longDate } from '../domain/format';
import { quickSteps } from '../domain/family';
import { ancestralShares, generationCode } from '../domain/generation';
import { HOUSES } from '../domain/houses';
import { baseName, knownAs, lifespan, shortName, specimenId } from '../domain/names';
import { TIER_INFO } from '../domain/provenance';
import { closestBond, findKinship } from '../domain/pathfinder';
import { royalStatus } from '../domain/royal';
import type { Person } from '../domain/schema';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { HouseMark, Share, SourceLinks, TierPill } from './ui';

function Relations({ title, list, contested }: { title: string; list: Person[]; contested?: ReadonlySet<string> }) {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const shown = list.filter((p) => !verifiedOnly || (p.verification !== 'heritage_context' && !contested?.has(p.id)));
  if (!shown.length) return null;
  return (
    <div className="relations">
      <h4>{title}</h4>
      <ul>
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => actions.select(p.id)}>
              <HouseMark house={p.house} size={16} />
              <span>
                {shortName(p.id)}
                {contested?.has(p.id) && <small className="relations__contested">filiação duvidosa</small>}
              </span>
              <span className="num">{p.birthYear ?? '–'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** «⚭» drawn, because phone fonts set it too small to read. */
const Rings = () => (
  <svg width="20" height="12" viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="6.5" cy="6" r="5" />
    <circle cx="13.5" cy="6" r="5" />
  </svg>
);

/** One tap to a relative, from the half-open sheet: the mesh stays in view and the camera follows. */
function QuickSteps({ id }: { id: string }) {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const steps = quickSteps(id, verifiedOnly);
  if (!steps.length) return null;
  return (
    <ul className="steps only-mobile" aria-label="Familiares próximos" key={id}>
      {steps.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            style={{ '--house': HOUSES[person(s.id).house].color } as CSSProperties}
            aria-label={`${s.relation}: ${shortName(s.id)}`}
            onClick={() => actions.select(s.id)}
          >
            <span aria-hidden="true">{s.mark === '⚭' ? <Rings /> : s.mark}</span>
            {(s.mark === '↑' || s.mark === '↔') && <span className="steps__relation">{s.relation}:</span>}
            {s.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Dossier() {
  const id = useStore((s) => s.selected);
  const expanded = useStore((s) => s.dossierExpanded);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const engine = useEngine();
  const drag = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  // The panel stays mounted from one person to the next: each record opens at its start.
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [id]);
  if (!id) return null;

  const p = person(id);
  const house = HOUSES[p.house];
  const shares = ancestralShares(id, verifiedOnly);
  const chain = id === ID.lourenco ? null : findKinship(ID.lourenco, id, verifiedOnly);
  const bond = id === ID.lourenco ? null : closestBond(ID.lourenco, id, verifiedOnly);
  const royal = royalStatus(id, verifiedOnly);
  const onlyByDoubt = verifiedOnly && royal !== 'recorded' && royalStatus(id) === 'recorded';
  const surely = new Set(siblingsOf(id, true).map((s) => s.id));
  const doubtfulSiblings = new Set(siblingsOf(id).flatMap((s) => (surely.has(s.id) ? [] : [s.id])));
  const contestedParent = neighbors(id).some((n) => n.relation === 'parent' && n.link.verification === 'disputed');
  const rechecked = !contestedParent && neighbors(id).some((n) => n.relation === 'parent' && recheckedLinks.has(n.link.id));
  const contested = new Set(neighbors(id).flatMap((n) => (n.link.verification === 'disputed' ? [n.id] : [])));
  const alias = knownAs(id);
  const title = baseName(p.name);
  const epithet = p.name.includes(',') ? p.name.slice(p.name.indexOf(',') + 1).trim() : null;

  const toggle = () => useStore.setState({ dossierExpanded: !expanded });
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
      if (expanded) useStore.setState({ dossierExpanded: false });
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
          {bond && <span className="dossier__bond only-mobile">{bond.term}</span>}
        </p>
        <QuickSteps id={id} />
        <button type="button" className="icon-button dossier__close" onClick={() => actions.select(null)} aria-label="Fechar ficha">
          <X size={18} aria-hidden="true" />
        </button>
        <button type="button" className="dossier__more only-mobile" onClick={toggle} aria-expanded={expanded}>
          {expanded ? 'Mostrar menos' : 'Abrir ficha'}
          <ChevronUp size={16} aria-hidden="true" />
        </button>
      </header>

      <div className="dossier__body" ref={body} tabIndex={0}>
        <div className="dossier__pills">
          <TierPill tier={p.verification} />
          {contestedParent && <span className="chip chip--contested" title={TIER_INFO.disputed.detail}>{TIER_INFO.disputed.label}</span>}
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
        {onlyByDoubt && (
          <p className="hint">
            A ascendência real registada passa por filiações duvidosas, que o filtro «Verificados» exclui. Por isso não se desenha coroa.
          </p>
        )}
        {royal === 'claimed' && !onlyByDoubt && (
          <p className="notice">
            Os dados de origem assinalam aqui ascendência real, mas esta base de dados não contém uma cadeia que a demonstre. Por isso não se desenha coroa.
          </p>
        )}
        {royal === 'progenitor' && (
          <p className="hint">Antepassado de reis. A coroa só marca quem é ou descende de um soberano registado.</p>
        )}
        {p.verification === 'heritage_context' && (
          <p className="notice">Apenas contexto. A ligação tracejada não prova filiação direta.</p>
        )}

        <Relations title="Pais" list={related(id, 'parent')} contested={contested} />
        <Relations title="Cônjuge" list={related(id, 'spouse')} />
        <Relations title="Filhos" list={related(id, 'child')} contested={contested} />
        <Relations title="Irmãos" list={siblingsOf(id)} contested={doubtfulSiblings} />
        <Relations title="Contexto histórico" list={related(id, 'heritage')} />

        <section className="dossier__section">
          <h3>Fontes</h3>
          <SourceLinks person={p} />
        </section>

        {chain && (
          <section className="dossier__section">
            <h3>Integridade da cadeia desde Lourenço</h3>
            <p className="audit" data-ok={(chain.audit.gaps === 0 && chain.audit.disputed === 0) || undefined}>{chain.audit.summary}</p>
            {disputedNote(chain.steps) && (
              <p className="hint">
                {disputedNote(chain.steps)}
              </p>
            )}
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
        <button
          type="button"
          className="icon-button"
          aria-label="Centrar na malha"
          title="Centrar na malha"
          onClick={() => {
            useStore.setState({ dossierExpanded: false });
            engine?.focusOn(id);
          }}
        >
          <Crosshair size={18} aria-hidden="true" />
        </button>
      </footer>
    </aside>
  );
}
