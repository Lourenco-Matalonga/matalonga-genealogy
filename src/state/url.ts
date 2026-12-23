import { hasPerson, person } from '../domain/graph';
import { isVerified } from '../domain/provenance';
import { useStore, VIEWS, type AppState, type View } from './store';

/** Only known ids and views are accepted; anything else in the query is ignored. */
export function parseUrl(search: string): Partial<AppState> {
  const q = new URLSearchParams(search);
  const out: Partial<AppState> = {};
  const verifiedOnly = q.get('verified') === '1';
  const known = (id: string | null | undefined): id is string =>
    !!id && hasPerson(id) && (!verifiedOnly || isVerified(person(id).verification));
  const view = q.get('view');
  if (VIEWS.includes(view as View)) out.view = view as View;
  if (verifiedOnly) out.verifiedOnly = true;
  // The Atlas covers the mesh: a record, a path or the royal line has nowhere to show there.
  if (out.view === 'atlas') return out;
  if (q.get('royal') === '1') out.royal = true;
  const p = q.get('p');
  if (known(p)) out.selected = p;
  const [a, b] = q.get('path')?.split('..') ?? [];
  if (known(a) && known(b)) Object.assign(out, { pathOpen: true, pathA: a, pathB: b, royal: false });
  // On phones the era feed would hide the path.
  if (out.view === 'chronos' && out.pathOpen) out.chronosMode = 'chart';
  return out;
}

export function toUrl(s: AppState): string {
  const parts: string[] = [];
  if (s.view !== 'astrolabe') parts.push(`view=${s.view}`);
  if (s.selected) parts.push(`p=${encodeURIComponent(s.selected)}`);
  if (s.pathOpen && s.pathA && s.pathB)
    parts.push(`path=${encodeURIComponent(s.pathA)}..${encodeURIComponent(s.pathB)}`);
  if (s.royal) parts.push('royal=1');
  if (s.verifiedOnly) parts.push('verified=1');
  return parts.length ? `?${parts.join('&')}` : '';
}

export function startUrlSync(): () => void {
  useStore.setState(parseUrl(window.location.search));
  const stop = useStore.subscribe((s) => {
    const next = toUrl(s);
    if (next === window.location.search) return;
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${next}`);
    } catch {
      // Safari allows 100 calls in 30 seconds. The next change writes the address again.
    }
  });
  return stop;
}
