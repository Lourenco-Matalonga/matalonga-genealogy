import { ancestorDepths, formatShare } from './generation';
import { neighbors, person, type Neighbor, type Relation } from './graph';
import { inLawTerm, relativeTerm } from './kinship';
import { sexOf } from './names';
import { isVerified } from './provenance';
import type { Link, LinkTier } from './schema';
import { LINK_TIERS } from './vocabulary';

interface PathStep {
  id: string;
  /** How this person relates to the previous one in the path (null for the first). */
  relation: Relation | null;
  link: Link | null;
}

interface ChainAudit {
  total: number;
  verified: number;
  gaps: number;
  disputed: number;
  byTier: Record<LinkTier, number>;
  summary: string;
}

export interface Kinship {
  from: string;
  to: string;
  steps: PathStep[];
  kind: 'self' | 'blood' | 'relation';
  /** "B é … de A" */
  term: string;
  commonAncestors: string[];
  up: number;
  down: number;
  yearSpan: [number, number] | null;
  audit: ChainAudit;
  /** Summed over the nearest recorded common ancestors; null when not a blood path. */
  share: string | null;
}

const bridge = (from: string, to: string): Neighbor | undefined =>
  neighbors(from).find((n) => n.id === to && (n.relation === 'parent' || n.relation === 'child'));

/** Child → ancestor id chain, choosing the lowest id when two parents are equally close. */
function climb(from: string, ancestor: string, verifiedOnly = false): string[] {
  const line = [from];
  let current = from;
  while (current !== ancestor) {
    const next = neighbors(current)
      .filter((n) => n.relation === 'parent' && (!verifiedOnly || isVerified(n.link.verification)))
      .map((n) => ({ id: n.id, d: ancestorDepths(n.id, verifiedOnly).get(ancestor) }))
      .filter((n): n is { id: string; d: number } => n.d !== undefined)
      .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))[0];
    if (!next) throw new Error(`${ancestor} is not an ancestor of ${from}`);
    line.push(next.id);
    current = next.id;
  }
  return line;
}

/** Ancestor-first line of descent. */
export const descentLine = (ancestor: string, descendant: string): string[] =>
  climb(descendant, ancestor).reverse();

function toSteps(ids: string[]): PathStep[] {
  return ids.map((id, i) => {
    if (i === 0) return { id, relation: null, link: null };
    const n = bridge(ids[i - 1]!, id);
    if (!n) throw new Error(`No parent link between ${ids[i - 1]} and ${id}`);
    return { id, relation: n.relation, link: n.link };
  });
}

function bfs(from: string, to: string, verifiedOnly: boolean): PathStep[] | null {
  const previous = new Map<string, { from: string; via: Neighbor } | null>([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !previous.has(to); i++) {
    const current = queue[i]!;
    const options = neighbors(current)
      .filter((n) => !verifiedOnly || isVerified(n.link.verification))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const via of options)
      if (!previous.has(via.id)) {
        previous.set(via.id, { from: current, via });
        queue.push(via.id);
      }
  }
  if (!previous.has(to)) return null;
  const steps: PathStep[] = [];
  let cursor = to;
  for (;;) {
    const p = previous.get(cursor);
    if (!p) break;
    steps.unshift({ id: cursor, relation: p.via.relation, link: p.via.link });
    cursor = p.from;
  }
  return [{ id: from, relation: null, link: null }, ...steps];
}

const INVERSE: Record<Relation, Relation> = {
  parent: 'child',
  child: 'parent',
  spouse: 'spouse',
  sibling: 'sibling',
  heritage: 'heritage',
};
function reverseSteps(steps: PathStep[]): PathStep[] {
  const r = [...steps].reverse();
  return r.map((s, i) => {
    const after = r[i - 1];
    return after?.relation
      ? { id: s.id, relation: INVERSE[after.relation], link: after.link }
      : { id: s.id, relation: null, link: null };
  });
}

const TIER_SHORT: Record<LinkTier, string> = {
  primary_verified: 'primária',
  geneall_verified: 'Geneall',
  archival_verified: 'arquivo',
  heritage_context: 'contexto histórico',
  disputed: 'contestada',
};

function auditChain(chain: readonly Link[]): ChainAudit {
  const byTier: Record<LinkTier, number> = Object.fromEntries(LINK_TIERS.map((t) => [t, 0])) as Record<LinkTier, number>;
  for (const l of chain) byTier[l.verification]++;
  const gaps = byTier.heritage_context;
  const { disputed } = byTier;
  const verified = chain.length - gaps - disputed;
  const breakdown = (['geneall_verified', 'primary_verified', 'archival_verified'] as const)
    .filter((t) => byTier[t] > 0)
    .map((t) => `${byTier[t]} ${TIER_SHORT[t]}`)
    .join(' + ');
  const summary =
    chain.length === 0
      ? 'Sem ligações a auditar'
      : [
          `${verified}/${chain.length} ligações verificadas`,
          ...(breakdown ? [breakdown] : []),
          ...(disputed ? [`${disputed} ${disputed === 1 ? 'contestada' : 'contestadas'}`] : []),
          `${gaps} ${gaps === 1 ? 'lacuna' : 'lacunas'} por verificar`,
        ].join(' · ');
  return { total: chain.length, verified, gaps, disputed, byTier, summary };
}

function spanOf(steps: PathStep[]): [number, number] | null {
  const years = steps.map((s) => person(s.id).birthYear).filter((y): y is number => y !== null);
  return years.length ? [Math.min(...years), Math.max(...years)] : null;
}

function compute(a: string, b: string, verifiedOnly: boolean): Kinship | null {
  const upA = ancestorDepths(a, verifiedOnly);
  const upB = ancestorDepths(b, verifiedOnly);
  const shared = [...upA.keys()].filter((id) => upB.has(id));
  if (shared.length > 0) {
    const total = (id: string) => upA.get(id)! + upB.get(id)!;
    const best = Math.min(...shared.map(total));
    const nearest = shared.filter((id) => total(id) === best).sort();
    const lca = nearest[0]!;
    const steps = toSteps([...climb(a, lca, verifiedOnly), ...climb(b, lca, verifiedOnly).reverse().slice(1)]);
    const up = upA.get(lca)!;
    const down = upB.get(lca)!;
    // One ancestor: 2^-n. A recorded couple doubles it, which is one generation less.
    const exponent = best - (nearest.length === 2 ? 1 : 0);
    return {
      from: a,
      to: b,
      steps,
      kind: a === b ? 'self' : 'blood',
      term: relativeTerm(up, down, nearest.length, sexOf(b)),
      commonAncestors: nearest,
      up,
      down,
      yearSpan: spanOf(steps),
      audit: auditChain(steps.flatMap((s) => (s.link ? [s.link] : []))),
      share: a === b ? null : formatShare(exponent),
    };
  }
  const steps = bfs(a, b, verifiedOnly);
  if (!steps) return null;
  return fromRelations(a, b, steps);
}

function fromRelations(a: string, b: string, steps: PathStep[]): Kinship {
  const relations = steps.flatMap((s) => (s.relation ? [s.relation] : []));
  return {
    from: a,
    to: b,
    steps,
    kind: 'relation',
    term: inLawTerm(relations, sexOf(b)),
    commonAncestors: [],
    up: relations.filter((r) => r === 'parent').length,
    down: relations.filter((r) => r === 'child').length,
    yearSpan: spanOf(steps),
    audit: auditChain(steps.flatMap((s) => (s.link ? [s.link] : []))),
    share: null,
  };
}

/**
 * Shortest blood path through the nearest recorded common ancestor, falling back to the
 * shortest path over every relation. Computed from the lower id so find(a,b) mirrors find(b,a).
 */
export function findKinship(a: string, b: string, verifiedOnly = false): Kinship | null {
  person(a);
  person(b);
  if (a <= b) return compute(a, b, verifiedOnly);
  const k = compute(b, a, verifiedOnly);
  if (!k) return null;
  const steps = reverseSteps(k.steps);
  if (k.kind === 'relation') return fromRelations(a, b, steps);
  return {
    ...k,
    from: a,
    to: b,
    steps,
    up: k.down,
    down: k.up,
    term: relativeTerm(k.down, k.up, k.commonAncestors.length, sexOf(b)),
  };
}

/** Shortest path over every relation, e.g. "cônjuge" where the blood path runs 40 hops. */
export function closestBond(a: string, b: string, verifiedOnly = false): Kinship | null {
  const steps = bfs(a, b, verifiedOnly);
  return steps && fromRelations(a, b, steps);
}
