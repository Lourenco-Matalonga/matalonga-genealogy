import { ChevronUp, Crosshair, Route, X } from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import { ID, isPresumedLiving, person, related, siblingsOf, neighbors, recheckedLinks, auditDate } from '../domain/graph';
import { ancestralShares } from '../domain/generation';
import { HOUSES } from '../domain/houses';
import { baseName, knownAs, lifespan, shortName, specimenId } from '../domain/names';
import { closestBond, findKinship } from '../domain/pathfinder';
import { royalStatus } from '../domain/royal';
import type { Person } from '../domain/schema';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { HouseMark, Share, SourceLinks, TierPill } from './ui';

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

const generationCode = (g: number): string => (g > 0 ? `G+${g}` : `G${Math.abs(g)}`);

export function Dossier() {
  const id = useStore((s) => s.selected);
  const expanded = useStore((s) => s.dossierExpanded);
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
    <aside className="dossier panel" data-expanded={expanded || undefined} aria-label={`Dossier: ${title}`}>
      <div className="sheet-handle only-mobile" onPointerDown={onDown} onPointerUp={onUp} aria-hidden="true">
        <i />
      </div>
      <header className="dossier__head">
        <div className="dossier__code">
          <HouseMark house={p.house} />
          <span>
            ID: {specimenId(id)} · {generationCode(p.generation)}
          </span>
        </div>
        <h2>{title}</h2>
        <p className="dossier__sub">
          {epithet && <span>{epithet}</span>}
          {alias && alias !== title && <span>{alias}</span>}
          <span className="num">{lifespan(id)}</span>
        </p>
        <button type="button" className="icon-button dossier__close" onClick={() => actions.select(null)} aria-label="Close dossier">
          <X size={18} aria-hidden="true" />
        </button>
        <button type="button" className="dossier__more only-mobile" onClick={toggle} aria-expanded={expanded}>
          {expanded ? 'Show less' : 'Open dossier'}
          <ChevronUp size={16} aria-hidden="true" />
        </button>
      </header>

      <div className="dossier__body" tabIndex={0}>
        <div className="dossier__pills">
          <TierPill tier={p.verification} />
          {rechecked && (
            <span className="chip" title={`Parents matched against the live Geneall record on ${auditDate}`}>
              Parents re-read {auditDate}
            </span>
          )}
        </div>
        <p className="dossier__role">{p.role}</p>

        {(shares.length > 0 || bond) && (
          <dl className="facts">
            {bond && (
              <div>
                <dt>To Lourenço</dt>
                <dd className="serif">{bond.term}</dd>
              </div>
            )}
            {shares.map((s) => (
              <div key={s.descendant}>
                <dt>DNA share · {s.descendant}</dt>
                <dd className="num"><Share value={s.label} /></dd>
                <dd className="facts__note">{s.generations} {s.generations === 1 ? 'generation' : 'generations'}</dd>
              </div>
            ))}
          </dl>
        )}
        {shares.some((s) => s.generations > 9) && (
          <p className="hint">
            A share of the family tree, not a measurement. DNA passes on in large pieces, so an ancestor this far back has most likely left none.
          </p>
        )}

        <p className="dossier__bio">{p.bio}</p>
        {royal === 'claimed' && (
          <p className="notice">
            The source dataset marks royal descent here, but this database holds no chain that shows it. No crown is drawn.
          </p>
        )}
        {p.verification === 'heritage_context' && (
          <p className="notice">Context only. The dashed link is not proof of direct parentage.</p>
        )}

        <Relations title="Parents" list={related(id, 'parent')} />
        <Relations title="Spouse" list={related(id, 'spouse')} />
        <Relations title="Children" list={related(id, 'child')} />
        <Relations title="Siblings" list={siblingsOf(id)} />
        <Relations title="Heritage context" list={related(id, 'heritage')} />

        <section className="dossier__section">
          <h3>Sources</h3>
          <SourceLinks person={p} />
        </section>

        {chain && (
          <section className="dossier__section">
            <h3>Chain integrity from Lourenço</h3>
            <p className="audit" data-ok={chain.audit.gaps === 0 || undefined}>{chain.audit.summary}</p>
          </section>
        )}

        <dl className="record">
          <div><dt>House</dt><dd>{house.name}</dd></div>
          <div><dt>Place</dt><dd>{p.location}</dd></div>
          {isPresumedLiving(p) && <div><dt>Privacy</dt><dd>Presumed living. Years only.</dd></div>}
        </dl>
      </div>

      <footer className="dossier__foot">
        <button
          type="button"
          className="button"
          onClick={() => (id === ID.lourenco ? actions.openPath(ID.lourenco, null) : actions.openPath(ID.lourenco, id))}
        >
          <Route size={16} aria-hidden="true" />
          {id === ID.lourenco ? 'Trace a path' : 'Trace to Lourenço'}
        </button>
        <button type="button" className="icon-button" aria-label="Centre on the mesh" title="Centre on the mesh" onClick={() => engine?.focusOn(id)}>
          <Crosshair size={18} aria-hidden="true" />
        </button>
      </footer>
    </aside>
  );
}
