import { people } from './graph';
import type { Person, Tier } from './schema';

export const TIER_INFO: Record<Tier, { label: string; short: string; rim: string; detail: string }> = {
  primary_verified: {
    label: 'Primary verified',
    short: 'Primary',
    rim: 'Solid rim',
    detail: 'Portuguese civil filiation: parents as stated on the civil record.',
  },
  geneall_verified: {
    label: 'Geneall verified',
    short: 'Geneall',
    rim: 'Double hairline rim',
    detail: 'Matched to an individual geneall.net person record.',
  },
  archival_verified: {
    label: 'Archival verified',
    short: 'Archival',
    rim: 'Bracketed rim',
    detail: 'Named in an official gazette, chamber of commerce or institutional record.',
  },
  heritage_context: {
    label: 'Heritage context',
    short: 'Context',
    rim: 'Dashed rim',
    detail: 'Historical origin context only. This is not proven direct parentage.',
  },
};

export const isVerified = (tier: Tier): boolean => tier !== 'heritage_context';

export type SourceKind = 'record' | 'portal';
/** A bare homepage or request form names the institution but cannot itself show the record. */
export function sourceKind(url: string): SourceKind {
  const u = new URL(url);
  return u.pathname === '/' || u.pathname.includes('Pedir-certidao') ? 'portal' : 'record';
}
export const hasDirectRecord = (p: Person): boolean =>
  p.sources.some((s) => sourceKind(s.url) === 'record');

export const domainOf = (url: string): string =>
  new URL(url).hostname.replace(/^www\./, '').replace(/^files\./, '');

export interface SourceEntry {
  url: string;
  label: string;
  kind: SourceKind;
  people: Person[];
}
/** Every external source grouped by domain, largest group first. */
export function sourceLedger(among: readonly Person[] = people): [string, SourceEntry[]][] {
  const byUrl = new Map<string, SourceEntry>();
  for (const p of among)
    for (const s of p.sources) {
      const e = byUrl.get(s.url) ?? { ...s, kind: sourceKind(s.url), people: [] };
      e.people.push(p);
      byUrl.set(s.url, e);
    }
  const groups = new Map<string, SourceEntry[]>();
  for (const e of byUrl.values()) {
    const d = domainOf(e.url);
    groups.set(d, [...(groups.get(d) ?? []), e]);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length);
}

export function tierCounts(items: readonly { verification: Tier }[]): Record<Tier, number> {
  const c: Record<Tier, number> = {
    primary_verified: 0,
    geneall_verified: 0,
    archival_verified: 0,
    heritage_context: 0,
  };
  for (const i of items) c[i.verification]++;
  return c;
}

export const verifiedPeopleCount = people.filter((p) => isVerified(p.verification)).length;
