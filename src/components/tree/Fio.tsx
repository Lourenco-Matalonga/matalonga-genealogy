import { ArrowDownUp, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { eraOf, type Era } from '../../domain/eras';
import { heritageOf, partnersOf } from '../../domain/family';
import { count } from '../../domain/format';
import { ID, person, siblingsOf } from '../../domain/graph';
import { HOUSES } from '../../domain/houses';
import { lineageOf, lineageSummary, locateInArm, type LineageArm, type LineageId } from '../../domain/lineages';
import { fullName, givenName, lifespan } from '../../domain/names';
import { closestBond, findKinship } from '../../domain/pathfinder';
import { placementYear } from '../../layout/chronos';
import { GOLD } from '../../scene/palette';
import { actions, useStore } from '../../state/store';
import { HouseMark } from '../ui';
import { Braid } from './Braid';
import { focusFromFio, RowActions, VerificationDot } from './fioParts';
import { KinStrip } from './KinStrip';
import { RoyalMark } from './PersonCard';

/** Kinship to whoever the arm starts from. */
const termFrom = (base: string, id: string): string =>
  id === base ? 'ponto de partida' : (base === ID.lourenco ? closestBond(base, id) : findKinship(base, id))!.term;

interface RowProps {
  id: string;
  code: string;
  arm: LineageArm;
  open: boolean;
  onToggle: () => void;
}

function Row({ id, code, arm, open, onToggle }: RowProps) {
  const focus = useStore((s) => s.focus);
  const p = person(id);
  const siblings = siblingsOf(id);
  const joins = arm.joins.get(id) ?? [];
  const [strip, setStrip] = useState(siblings.length > 1 && id === arm.chain.at(-1));
  const [joined, setJoined] = useState<number | null>(() => {
    const at = joins.findIndex((line) => line.includes(focus));
    return at >= 0 ? at : null;
  });
  const context = id === arm.context;
  const founderShown = arm.chain.at(-1);
  return (
    <li className="fio__row" data-id={id} data-open={open || undefined} data-context={context || undefined} aria-current={focus === id || undefined}>
      <span className="fio__mark"><HouseMark house={p.house} size={20} /></span>
      <button type="button" className="fio__person" aria-expanded={open} onClick={onToggle}>
        <span className="fio__meta">
          <b>{context ? 'Contexto histórico' : code}</b>
          <RoyalMark id={id} size={13} />
          <VerificationDot id={id} />
          <span className="num">{lifespan(id)}</span>
        </span>
        <span className="fio__name">{fullName(id)}</span>
        <span className="fio__term">{context ? 'filiação não provada' : termFrom(arm.base, id)}</span>
      </button>
      {!context && partnersOf(id).map(({ person: s, married }) => (
        <button key={s.id} type="button" className="fio__spouse" onClick={() => focusFromFio(s.id)}>
          <span aria-hidden="true">{married ? '⚭' : '+'}</span>
          <span><span className="sr-only">{married ? 'Cônjuge: ' : 'Descendência com '}</span>{fullName(s.id)}</span>
          {s.birthYear !== null && <span className="num">{lifespan(s.id)}</span>}
        </button>
      ))}
      {(siblings.length > 0 || joins.length > 0) && !context && (
        <div className="fio__chips">
          {siblings.length > 0 && (
            <button type="button" aria-expanded={strip} onClick={() => setStrip(!strip)}>
              Irmãos · {siblings.length}
            </button>
          )}
          {joins.map((line, i) => (
            <button key={line[0]} type="button" className="fio__join" aria-expanded={joined === i} onClick={() => setJoined(joined === i ? null : i)}>
              ⤷ Entra aqui: {line[0] === founderShown ? `outra linha de ${givenName(line[0]!)}` : fullName(line[0]!)}
            </button>
          ))}
        </div>
      )}
      {strip && siblings.length > 0 && <KinStrip label={`Irmãos · ${siblings.length}`} people={siblings} onPick={focusFromFio} />}
      {joined !== null && joins[joined] && (
        <KinStrip label={count(joins[joined].length, 'geração', 'gerações')} people={joins[joined].map(person)} onPick={focusFromFio} />
      )}
      {open && <RowActions id={id} />}
    </li>
  );
}

interface Entry {
  id: string;
  code: string;
}

/** Consecutive people of one era. */
function byEra(entries: readonly Entry[]): { era: Era; entries: Entry[] }[] {
  const groups: { era: Era; entries: Entry[] }[] = [];
  for (const e of entries) {
    const era = eraOf(placementYear(e.id));
    const last = groups.at(-1);
    if (last?.era === era) last.entries.push(e);
    else groups.push({ era, entries: [e] });
  }
  return groups;
}

function Spine({ arm, inverted }: { arm: LineageArm; inverted: boolean }) {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [open, setOpen] = useState<string | null>(null);
  const line = arm.chain.map((id, i): Entry => ({ id, code: `G${i}` }));
  if (arm.context && heritageOf(arm.chain.at(-1)!, verifiedOnly).length) line.push({ id: arm.context, code: '' });
  const groups = byEra(inverted ? line.reverse() : line);
  const list = useRef<HTMLDivElement>(null);
  // Open at the person the Árvore is on (or the row where their joining line enters).
  useEffect(() => {
    const { focus } = useStore.getState();
    const loc = locateInArm(arm, focus);
    if (loc && loc.row !== arm.chain[0])
      list.current?.querySelector(`[data-id="${loc.row}"]`)?.scrollIntoView({ block: 'center' });
  }, [arm]);
  const jump = (era: string) =>
    list.current
      ?.querySelector(`[data-era="${era}"]`)
      ?.scrollIntoView({ behavior: useStore.getState().motion ? 'smooth' : 'auto' });
  return (
    <div className="fio__spine" data-rail={groups.length > 2 || undefined}>
      <div className="fio__scroll" ref={list} tabIndex={0} aria-label="Fio de linhagem">
        {groups.map(({ era, entries }) => (
          <section key={era.id} data-era={era.id} aria-label={era.name}>
            <h3 className="fio__era">
              {era.name} <span>· {era.from}–{era.to}</span>
            </h3>
            <ol>
              {entries.map((e) => (
                <Row key={e.id} {...e} arm={arm} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)} />
              ))}
            </ol>
          </section>
        ))}
      </div>
      {groups.length > 2 && (
        <nav className="fio__jump" aria-label="Épocas">
          {groups.map(({ era }) => (
            <button key={era.id} type="button" title={era.name} aria-label={`${era.name}, desde ${era.from}`} onClick={() => jump(era.id)}>
              {era.from}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

/** One lineage as a continuous thread, person by person. */
export function Fio({ id }: { id: LineageId }) {
  const l = lineageOf(id);
  const [inverted, setInverted] = useState(false);
  const [tab, setTab] = useState(() => {
    const { focus } = useStore.getState();
    return Math.max(0, l.arms.findIndex((a) => locateInArm(a, focus) !== null));
  });
  const arm = l.arms[tab]!;
  const tabbed = l.arms.length > 1 && !l.braid;
  return (
    <aside
      className="fio panel"
      style={{ '--house': HOUSES[l.house].color, '--rail': l.royal ? GOLD : HOUSES[l.house].color } as CSSProperties}
      aria-label={`Fio de linhagem: ${l.title}`}
    >
      <header className="fio__head">
        <h2>{l.title}</h2>
        <button type="button" className="icon-button" aria-pressed={inverted} aria-label="Inverter a ordem" title="Inverter" onClick={() => setInverted(!inverted)}>
          <ArrowDownUp size={17} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label="Fechar o fio" onClick={actions.closeFio}>
          <X size={18} aria-hidden="true" />
        </button>
        <p>{lineageSummary(l)}</p>
      </header>
      {tabbed && (
        <div className="segmented fio__tabs" role="group" aria-label="Avós reais de Maria Rita">
          {l.arms.map((a, i) => (
            <button key={a.key} type="button" aria-pressed={i === tab} onClick={() => setTab(i)}>{a.label}</button>
          ))}
        </div>
      )}
      {tabbed && <p className="fio__base">Gerações e parentesco contados a partir de Maria Rita.</p>}
      {l.braid ? <Braid lineage={l} inverted={inverted} /> : <Spine key={arm.key} arm={arm} inverted={inverted} />}
    </aside>
  );
}
