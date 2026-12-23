import { ArrowRight, ArrowUpRight, Crown, Download, Map as MapIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { count, longDate } from '../domain/format';
import { generationsBack } from '../domain/generation';
import { auditDate, links, people, recheckedLinks } from '../domain/graph';
import { HOUSE_LIST, HOUSES } from '../domain/houses';
import type { HouseId } from '../domain/schema';
import { lifespan, baseName } from '../domain/names';
import { hasDirectRecord, isVerified, sourceLedger, tierCounts } from '../domain/provenance';
import { fold } from '../domain/search';
import { actions, useStore } from '../state/store';
import { ExportBar, PrintCover, PrintRegister } from './Export';
import { OriginsMap } from './OriginsMap';
import { RoyalAudit } from './RoyalAudit';
import { HouseMark, TierMeter, TierPill } from './ui';

const LEDGER_PREVIEW = 8;

/** Where the reader left the Atlas, for when they come back from a person's record. */
const left = { top: 0, query: '', ledgers: new Set<string>() };

function Ledger({ id, domain, entries }: { id: string; domain: string; entries: ReturnType<typeof sourceLedger>[number][1] }) {
  const [all, setAll] = useState(left.ledgers.has(id));
  const toggle = () => {
    if (all) left.ledgers.delete(id);
    else left.ledgers.add(id);
    setAll(!all);
  };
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
                  {e.kind === 'portal' ? 'Página geral, sem registo direto' : e.people.length === 1 ? e.label : `${e.people.length} pessoas`}
                </small>
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {entries.length > LEDGER_PREVIEW && (
        <button type="button" className="button button--quiet" onClick={toggle}>
          {all ? 'Mostrar menos' : `Mostrar todas (${entries.length})`}
        </button>
      )}
    </section>
  );
}

export function Atlas() {
  const id = useStore((s) => s.atlasHouse);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [query, setQuery] = useState(left.query);
  const scroller = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const toHouse = useRef(false);
  const audit = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<'audit' | 'map' | 'house'>('audit');
  const markSection = () => {
    const passed = (e: HTMLElement | null) => e !== null && e.getBoundingClientRect().top <= window.innerHeight / 2;
    setAt(passed(page.current) ? 'house' : passed(map.current) ? 'map' : 'audit');
  };
  const house = HOUSES[id];
  const filter = (text: string) => {
    left.query = text;
    setQuery(text);
  };
  // Before the first paint, so that the page comes back where it was instead of jumping there.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = left.top;
    markSection();
  }, []);
  // Choosing a house brings its page up; the comparison stays above it.
  const showPage = () => page.current?.scrollIntoView({ block: 'start' });
  useEffect(() => {
    if (toHouse.current) showPage();
    toHouse.current = false;
  }, [id]);
  const choose = (next: HouseId) => {
    if (next === id) return showPage();
    toHouse.current = true;
    filter('');
    useStore.setState({ atlasHouse: next });
  };

  const members = useMemo(
    () =>
      people
        .filter((p) => p.house === id && (!verifiedOnly || isVerified(p.verification)))
        .sort((a, b) => generationsBack(a.id) - generationsBack(b.id) || (a.birthYear ?? 0) - (b.birthYear ?? 0)),
    [id, verifiedOnly],
  );
  const memberIds = useMemo(() => new Set(members.map((p) => p.id)), [members]);
  const houseLinks = links.filter(
    (l) => (memberIds.has(l.source) || memberIds.has(l.target)) && (!verifiedOnly || isVerified(l.verification)),
  );
  const rechecked = houseLinks.filter((l) => recheckedLinks.has(l.id)).length;
  const years = members.map((p) => p.birthYear).filter((y): y is number => y !== null);
  const needle = fold(query);
  const rows = members.filter((p) => fold(`${p.name} ${p.role} ${p.birthYear ?? ''} ${p.location}`).includes(needle));
  const withoutRecord = members.filter((p) => !hasDirectRecord(p)).length;

  return (
    <div className="atlas" ref={scroller} tabIndex={-1} onScroll={(e) => { left.top = e.currentTarget.scrollTop; markSection(); }}>
      <nav className="atlas__rail" aria-label="Secções do Atlas">
        <button type="button" aria-current={at === 'audit' || undefined} onClick={() => audit.current?.scrollIntoView({ block: 'start' })}>
          <Crown size={18} strokeWidth={1.6} color="#FFDF8C" aria-hidden="true" />
          Auditoria real
        </button>
        <button type="button" aria-current={at === 'map' || undefined} onClick={() => map.current?.scrollIntoView({ block: 'start' })}>
          <MapIcon size={18} strokeWidth={1.6} aria-hidden="true" />
          Mapa das Origens
        </button>
        {HOUSE_LIST.map((h) => (
          <button key={h.id} type="button" aria-current={(at === 'house' && h.id === id) || undefined} onClick={() => choose(h.id)}>
            <HouseMark house={h.id} />
            {h.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            scroller.current?.scrollTo({ top: 0 });
            document.getElementById('exportar')?.focus({ preventScroll: true });
          }}
        >
          <Download size={18} strokeWidth={1.6} aria-hidden="true" />
          Exportar e imprimir
        </button>
      </nav>
      <div className="atlas__content">
      <PrintCover />
      <ExportBar />
      <div className="atlas__stop" ref={audit}><RoyalAudit /></div>
      <div className="atlas__stop" ref={map}><OriginsMap /></div>
      <PrintRegister />
      <article className="atlas__page" ref={page} key={id} style={{ '--house': house.color } as React.CSSProperties}>
        <header className="atlas__hero">
          <HouseMark house={id} size={58} />
          <div>
            <h1>{house.name}</h1>
            <p>{house.seat}</p>
          </div>
        </header>
        <p className="atlas__summary">{house.summary}</p>
        <dl className="facts facts--wide">
          <div><dt>Pessoas</dt><dd className="num">{members.length}</dd></div>
          <div><dt>Anos de nascimento</dt><dd className="num">{years.length ? `${Math.min(...years)}–${Math.max(...years)}` : 'não registados'}</dd></div>
          <div><dt>Ligações</dt><dd className="num">{houseLinks.length}</dd></div>
          {rechecked > 0 && (
            <div>
              <dt>Filiações auditadas</dt>
              <dd className="num">{rechecked}</dd>
              <dd className="facts__note">no Geneall, a {longDate(auditDate)}</dd>
            </div>
          )}
        </dl>

        <section>
          <h3>Percurso migratório</h3>
          <ol className="trail">
            {house.trail
              .filter((t) => !verifiedOnly || !t.context)
              .map((t, i) => (
                <li key={t.place} data-context={t.context || undefined}>
                  {i > 0 && <ArrowRight size={15} aria-hidden="true" />}
                  <span>{t.place}{t.context && <small>contexto</small>}</span>
                </li>
              ))}
          </ol>
        </section>

        <section>
          <h3>Verificação</h3>
          <TierMeter counts={tierCounts(members)} />
          {withoutRecord > 0 && (
            <p className="hint">
              {withoutRecord} de {count(members.length, 'pessoa', 'pessoas')} {withoutRecord === 1 ? 'cita' : 'citam'} uma instituição cujo registo não tem ligação pública. Essas entradas abrem a página geral da instituição.
            </p>
          )}
        </section>

        <div className="atlas__columns">
          <section>
            <h3>O nome</h3>
            <p>{house.etymology}</p>
          </section>
          <section>
            <h3>Heráldica</h3>
            <p>{house.heraldry}</p>
          </section>
        </div>

        <section>
          <div className="atlas__tablehead">
            <h3>Membros</h3>
            <input type="search" value={query} onChange={(e) => filter(e.target.value)} placeholder="Filtrar membros" aria-label="Filtrar membros" />
          </div>
          <table className="members">
            <thead>
              <tr><th scope="col">Nome</th><th scope="col">Anos</th><th scope="col">Geração</th><th scope="col">Verificação</th></tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} onClick={() => actions.reveal(p.id)}>
                  <td>
                    <button type="button" onClick={(e) => { e.stopPropagation(); actions.reveal(p.id); }}>{baseName(p.name)}</button>
                    <small>{p.role}</small>
                  </td>
                  <td className="num">{lifespan(p.id)}</td>
                  <td className="num">{Math.abs(generationsBack(p.id))}</td>
                  <td><TierPill tier={p.verification} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="hint">Nenhum membro corresponde a «{query}».</p>}
        </section>

        <section>
          <h3>Fontes externas</h3>
          <div className="ledgers">
            {sourceLedger(members).map(([domain, entries]) => (
              <Ledger key={`${id}/${domain}`} id={`${id}/${domain}`} domain={domain} entries={entries} />
            ))}
          </div>
        </section>
      </article>
      </div>
    </div>
  );
}
