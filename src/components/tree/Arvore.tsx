import { useEffect, useRef, useState } from 'react';
import { count } from '../../domain/format';
import { heritageOf, isShown, parentLabel, parentsOf, partnersOf, type Parent } from '../../domain/family';
import { depthsFromLourenco, generationCode } from '../../domain/generation';
import { ID, person, related, siblingsOf } from '../../domain/graph';
import { HOUSES } from '../../domain/houses';
import { lineageThrough } from '../../domain/lineages';
import { fullName, lifespan, specimenId } from '../../domain/names';
import { closestBond } from '../../domain/pathfinder';
import { highwayNodes } from '../../domain/royal';
import type { Person } from '../../domain/schema';
import { actions, useStore } from '../../state/store';
import { HouseMark, TierPill } from '../ui';
import { BranchList, BranchSheet } from './BranchSheet';
import { Filament, type Strand } from './Filament';
import { Fio } from './Fio';
import { KinStrip } from './KinStrip';
import { GhostCard, houseStyle, PersonCard, RoyalMark } from './PersonCard';
import { Stepper } from './Stepper';
import { Trail } from './Trail';

/** Ancestors this far up get a shortcut back down the whole line. */
const FIO_FROM = 3;

/** Two strands of the marriage helix. */
const Helix = () => (
  <svg width="30" height="14" viewBox="0 0 30 14" fill="none" aria-hidden="true" className="helix">
    <path d="M1 7Q5 -2 9 7T17 7T25 7L29 4" />
    <path d="M1 7Q5 16 9 7T17 7T25 7L29 10" strokeOpacity=".55" />
  </svg>
);

const strandTo = (from: Person, x: number, focus: Person): Strand => ({
  x,
  color: HOUSES[from.house].color,
  royal: highwayNodes.has(from.id) && highwayNodes.has(focus.id),
});

const MISSING = { m: 'Pai não registado', f: 'Mãe não registada' } as const;

function ParentsRow({ parents, heritage }: { parents: Parent[]; heritage: Person[] }) {
  if (parents.length === 0 && heritage.length > 0)
    return (
      <div className="kin-row">
        {heritage.map((p) => <PersonCard key={p.id} person={p} variant="context" label="Contexto histórico" />)}
      </div>
    );
  if (parents.length === 0)
    return (
      <div className="kin-row">
        <GhostCard>Pais não registados. A linha termina aqui.</GhostCard>
      </div>
    );
  const [only] = parents;
  const missing = parents.length === 1 ? MISSING[only!.sex === 'm' ? 'f' : 'm'] : null;
  return (
    <div className="kin-row">
      {parents.map((p) => <PersonCard key={p.person.id} person={p.person} variant="kin" label={parentLabel(p.sex)} />)}
      {missing && <GhostCard>{only!.sex ? missing : 'Outro progenitor não registado'}</GhostCard>}
    </div>
  );
}

const GHOST = { color: '', ghost: true } as const;
function parentStrands(parents: Parent[], focus: Person): Strand[] {
  if (parents.length === 0) return [{ x: 50, ...GHOST }];
  const strands = parents.map((p, i) => strandTo(p.person, i ? 75 : 25, focus));
  return parents.length === 1 ? [...strands, { x: 75, ...GHOST }] : strands;
}

function Focal({ person: p }: { person: Person }) {
  const { id } = p;
  const back = depthsFromLourenco.get(id) ?? 0;
  const thread = back >= FIO_FROM ? lineageThrough(id) : null;
  const term = id === ID.lourenco ? 'O centro da malha' : `${closestBond(ID.lourenco, id)!.term} de Lourenço`;
  return (
    <article key={id} className="focal panel" style={houseStyle(p)} aria-label={fullName(id)}>
      <p className="focal__code">
        <HouseMark house={p.house} size={16} />
        <span>{specimenId(id)} · {generationCode(id)}</span>
        <RoyalMark id={id} size={16} />
      </p>
      <h1>{fullName(id)}</h1>
      <p className="focal__facts">
        <span className="num">{lifespan(id)}</span>
        <TierPill tier={p.verification} brief />
        <span className="focal__term">{term}</span>
      </p>
      <div className="focal__actions">
        <button type="button" className="button" onClick={() => actions.openDossier(id)}>Ver ficha</button>
        <button type="button" className="button" onClick={() => actions.showInAstrolabe(id)}>Ver no Astrolábio</button>
        {back >= FIO_FROM && (
          <button
            type="button"
            className="button button--gold"
            onClick={() => (thread ? actions.openFio(thread.lineage.id) : actions.openPath(ID.lourenco, id))}
          >
            Fio até Lourenço
          </button>
        )}
      </div>
    </article>
  );
}

function ChildrenRow({ title, list }: { title: string; list: Person[] }) {
  const trail = useStore((s) => s.trail);
  return (
    <section className="tree__children" aria-label={title}>
      <h2 className="tree__heading">{title}</h2>
      <div className="kin-row" data-many={list.length > 2 || undefined}>
        {list.map((p) => <PersonCard key={p.id} person={p} variant="child" cameFrom={trail.includes(p.id)} />)}
      </div>
    </section>
  );
}

function Stage() {
  const id = useStore((s) => s.focus);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => stage.current?.scrollTo({ top: 0 }), [id]);

  const p = person(id);
  const parents = parentsOf(id).filter((x) => isShown(x.person, verifiedOnly));
  const heritage = heritageOf(id, verifiedOnly);
  const isContext = p.verification === 'heritage_context';
  const partners = partnersOf(id);
  const siblings = siblingsOf(id);
  const children = isContext ? heritage : related(id, 'child');
  const grandparents = parents.map((x) => parentsOf(x.person.id));
  const many = children.length > 2;
  return (
    <div className="tree__stage" ref={stage}>
      <div className="tree__column">
        {grandparents.some((g) => g.length > 0) && (
          <div className="grandparents">
            {grandparents.map((pair, i) => (
              <div key={parents[i]!.person.id}>
                {pair.map((g) => <PersonCard key={g.person.id} person={g.person} variant="mini" label={g.sex && (g.sex === 'm' ? 'Avô' : 'Avó')} />)}
              </div>
            ))}
          </div>
        )}
        <section aria-label="Progenitores">
          <ParentsRow parents={parents} heritage={isContext ? [] : heritage} />
        </section>
        <Filament towards="parents" strands={parentStrands(parents, p)} />
        <Focal person={p} />
        {(partners.length > 0 || siblings.length > 0) && (
          <div className="tree__beside">
            {partners.map(({ person: s, married }) => (
              <button key={s.id} type="button" className="spouse" style={houseStyle(s)} onClick={() => actions.focusPerson(s.id)}>
                <Helix />
                <span className="spouse__label">{married ? 'Cônjuge' : 'Descendência com'}</span>
                <span className="spouse__name">{fullName(s.id)}</span>
                {s.birthYear !== null && <span className="num">{lifespan(s.id)}</span>}
              </button>
            ))}
            {siblings.length > 0 && (
              <KinStrip label={`Irmãos · ${siblings.length}`} people={siblings} onPick={actions.focusPerson} />
            )}
          </div>
        )}
        {children.length > 0 && (
          <>
            <Filament
              towards="children"
              strands={
                isContext
                  ? [{ x: 50, ...GHOST }]
                  : (many ? [17, 50, 83] : children.length === 2 ? [25, 75] : [50]).map((x, i) => strandTo(children[i]!, x, p))
              }
            />
            <ChildrenRow title={isContext ? 'Contexto de' : count(children.length, 'filho', 'filhos')} list={children} />
          </>
        )}
        <p className="tree__keys">
          <kbd>↑</kbd> sobe pela ascendência mais longa <kbd>↓</kbd> desce <kbd>←</kbd> <kbd>→</kbd> irmãos e cônjuge
        </p>
      </div>
    </div>
  );
}

function Tree() {
  const fio = useStore((s) => s.fio);
  const [branches, setBranches] = useState(false);
  return (
    <section className="tree" data-fio={fio ? true : undefined} aria-label="Árvore">
      <Trail />
      <aside className="tree__rail panel" aria-label="Ramos">
        <h2>Ramos</h2>
        <BranchList />
      </aside>
      <Stage />
      <Stepper onBranches={() => setBranches(true)} />
      {fio && <Fio key={fio} id={fio} />}
      {branches && <BranchSheet onClose={() => setBranches(false)} />}
    </section>
  );
}

/** The guided view: one person at a time, parents above, children below. */
export function Arvore() {
  return useStore((s) => s.view === 'tree') ? <Tree /> : null;
}
