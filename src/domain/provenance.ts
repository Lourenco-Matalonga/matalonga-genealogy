import { people } from './graph';
import type { LinkTier, Person, Tier } from './schema';

interface TierInfo {
  label: string;
  short: string;
  detail: string;
}
export const TIER_INFO: Record<LinkTier, TierInfo> & Record<Tier, { rim: string }> = {
  primary_verified: {
    label: 'Verificação primária',
    short: 'Primária',
    rim: 'Contorno contínuo',
    detail: 'Filiação civil portuguesa: pais conforme constam do registo civil ou do registo familiar direto.',
  },
  geneall_verified: {
    label: 'Verificado no Geneall',
    short: 'Geneall',
    rim: 'Contorno duplo fino',
    detail: 'Corresponde a uma ficha individual em geneall.net.',
  },
  archival_verified: {
    label: 'Verificado em arquivo',
    short: 'Arquivo',
    rim: 'Contorno em cantos',
    detail: 'Consta de um registo paroquial, de um jornal oficial ou de um registo institucional.',
  },
  heritage_context: {
    label: 'Contexto histórico',
    short: 'Contexto',
    rim: 'Contorno tracejado',
    detail: 'Apenas contexto de origem histórica. Não é filiação direta comprovada.',
  },
  disputed: {
    label: 'Filiação duvidosa',
    short: 'Duvidosa',
    detail: 'O Geneall publica esta filiação, mas nenhum documento encontrado a prova, ou a bibliografia rejeita-a.',
  },
};

export const isVerified = (tier: LinkTier): boolean => tier !== 'heritage_context' && tier !== 'disputed';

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
