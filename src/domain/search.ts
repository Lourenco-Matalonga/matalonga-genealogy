import { people } from './graph';
import { searchNames } from './names';
import type { Person } from './schema';

export const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** 0 = no match. Whole prefix > word > word prefix > substring > in-order letters. */
function scoreToken(haystack: string, token: string): number {
  if (haystack.startsWith(token)) return 1;
  // "Louis VI" is not Louis VIII.
  if (`${haystack} `.includes(` ${token} `)) return 0.9;
  if (haystack.includes(` ${token}`)) return 0.85;
  if (haystack.includes(token)) return 0.6;
  if (token.length < 4) return 0;
  let from = 0;
  let first = -1;
  for (const ch of token) {
    const at = haystack.indexOf(ch, from);
    if (at < 0) return 0;
    if (first < 0) first = at;
    from = at + 1;
  }
  const tightness = token.length / (from - first);
  return tightness > 0.6 ? 0.3 * tightness : 0;
}

const index = people.map((p) => ({
  person: p,
  name: fold(searchNames(p.id)),
  detail: fold(`${p.role} ${p.location} ${p.tags.join(' ')} ${p.birthYear ?? ''} ${p.id}`),
}));

export function searchPeople(query: string, limit = 24): Person[] {
  const tokens = fold(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [];
  return index
    .map(({ person: p, name, detail }) => {
      let total = 0;
      for (const t of tokens) {
        const s = Math.max(scoreToken(name, t), detail.includes(t) ? 0.35 : 0);
        if (s === 0) return { p, score: 0 };
        total += s;
      }
      return { p, score: total / tokens.length + (p.isAnchor ? 0.05 : 0) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.p.generation - a.p.generation)
    .slice(0, limit)
    .map((r) => r.p);
}
