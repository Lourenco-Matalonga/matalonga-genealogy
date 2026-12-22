import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { auditDate, links, people, recheckedLinks } from '../domain/graph';
import { HOUSE_LIST, HOUSES } from '../domain/houses';
import { lifespan, baseName } from '../domain/names';
import { hasDirectRecord, isVerified, sourceLedger, tierCounts } from '../domain/provenance';
import { fold } from '../domain/search';
import { actions, useStore } from '../state/store';
import { HouseMark, TierMeter, TierPill } from './ui';

const LEDGER_PREVIEW = 8;

function Ledger({ domain, entries }: { domain: string; entries: ReturnType<typeof sourceLedger>[number][1] }) {
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, LEDGER_PREVIEW);
  return (
    <section className="ledger">
      <h4>
        {domain} <span className="num">{entries.length}</span>
      </h4>
      <ul>
        {shown.map((e) => (
          <li key={e.url}>
            <a href={e.url} target="_blank" rel="noopener noreferrer">
              <span>
                {e.people.length === 1 ? baseName(e.people[0]!.name) : e.label}
                <small>
                  {e.kind === 'portal' ? 'Homepage, no direct record' : e.people.length === 1 ? e.label : `${e.people.length} people`}
                </small>
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {entries.length > LEDGER_PREVIEW && (
        <button type="button" className="button button--quiet" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${entries.length}`}
        </button>
      )}
    </section>
  );
}

export function Atlas() {
  const view = useStore((s) => s.view);
  const id = useStore((s) => s.atlasHouse);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [query, setQuery] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const house = HOUSES[id];
  useEffect(() => {
    setQuery('');
    scroller.current?.scrollTo({ top: 0 });
  }, [id]);

  const members = useMemo(
    () =>
      people
        .filter((p) => p.house === id && (!verifiedOnly || isVerified(p.verification)))
        .toSorted((a, b) => b.generation - a.generation || (a.birthYear ?? 0) - (b.birthYear ?? 0)),
    [id, verifiedOnly],
  );
  const memberIds = useMemo(() => new Set(members.map((p) => p.id)), [members]);
  const houseLinks = links.filter((l) => memberIds.has(l.source) || memberIds.has(l.target));
  const rechecked = houseLinks.filter((l) => recheckedLinks.has(l.id)).length;
  const years = members.map((p) => p.birthYear).filter((y): y is number => y !== null);
  const needle = fold(query);
  const rows = members.filter((p) => fold(`${p.name} ${p.role} ${p.birthYear ?? ''} ${p.location}`).includes(needle));
  const withoutRecord = members.filter((p) => !hasDirectRecord(p)).length;
  if (view !== 'atlas') return null;

  return (
    <div className="atlas" ref={scroller} tabIndex={-1}>
      <nav className="atlas__rail" aria-label="Houses">
        {HOUSE_LIST.map((h) => (
          <button key={h.id} type="button" aria-pressed={h.id === id} onClick={() => useStore.setState({ atlasHouse: h.id })}>
            <HouseMark house={h.id} />
            {h.short}
          </button>
        ))}
      </nav>
      <article className="atlas__page" key={id} style={{ '--house': house.color } as React.CSSProperties}>
        <header className="atlas__hero">
          <HouseMark house={id} size={58} />
          <div>
            <h1>{house.name}</h1>
            <p>{house.seat}</p>
          </div>
        </header>
        <p className="atlas__summary">{house.summary}</p>
        <dl className="facts facts--wide">
          <div><dt>People</dt><dd className="num">{members.length}</dd></div>
          <div><dt>Birth years</dt><dd className="num">{years.length ? `${Math.min(...years)}–${Math.max(...years)}` : 'not recorded'}</dd></div>
          <div><dt>Links</dt><dd className="num">{houseLinks.length}</dd></div>
          {rechecked > 0 && (
            <div>
              <dt>Parentage re-read</dt>
              <dd className="num">{rechecked}</dd>
              <dd className="facts__note">on Geneall, {auditDate}</dd>
            </div>
          )}
        </dl>

        <section>
          <h3>Migration trail</h3>
          <ol className="trail">
            {house.trail
              .filter((t) => !verifiedOnly || !t.context)
              .map((t, i) => (
                <li key={t.place} data-context={t.context || undefined}>
                  {i > 0 && <ArrowRight size={15} aria-hidden="true" />}
                  <span>{t.place}{t.context && <small>context</small>}</span>
                </li>
              ))}
          </ol>
        </section>

        <section>
          <h3>Verification</h3>
          <TierMeter counts={tierCounts(members)} />
          {withoutRecord > 0 && (
            <p className="hint">
              {withoutRecord} of {members.length} cite an institution whose record has no public link. Those entries open its homepage.
            </p>
          )}
        </section>

        <div className="atlas__columns">
          <section>
            <h3>The name</h3>
            <p>{house.etymology}</p>
          </section>
          <section>
            <h3>Heraldry</h3>
            <p>{house.heraldry}</p>
          </section>
        </div>

        <section>
          <div className="atlas__tablehead">
            <h3>Members</h3>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter members" aria-label="Filter members" />
          </div>
          <table className="members">
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Years</th><th scope="col">Gen</th><th scope="col">Verification</th></tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} onClick={() => actions.reveal(p.id)}>
                  <td>
                    <button type="button" onClick={(e) => { e.stopPropagation(); actions.reveal(p.id); }}>{baseName(p.name)}</button>
                    <small>{p.role}</small>
                  </td>
                  <td className="num">{lifespan(p.id)}</td>
                  <td className="num">{Math.abs(p.generation)}</td>
                  <td><TierPill tier={p.verification} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="hint">No member matches “{query}”.</p>}
        </section>

        <section>
          <h3>External sources</h3>
          <div className="ledgers">
            {sourceLedger(members).map(([domain, entries]) => (
              <Ledger key={domain} domain={domain} entries={entries} />
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
