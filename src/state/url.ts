import { hasPerson, ID, person } from '../domain/graph';
import { LINEAGE_IDS, type LineageId } from '../domain/lineages';
import { isVerified } from '../domain/provenance';
import { nextTrail } from '../domain/trail';
import { initialState, useStore, VIEWS, type AppState, type View } from './store';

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
  if (q.get('royal') === '1') out.royal = true;
  const p = q.get('p');
  if (known(p)) out.selected = p;
  const [a, b] = q.get('path')?.split('..') ?? [];
  if (known(a) && known(b)) Object.assign(out, { pathOpen: true, pathA: a, pathB: b, royal: false });

  const drawnOnMesh = out.pathOpen || out.royal;
  const f = q.get('f');
  const fio = q.get('fio');
  const knownFio = LINEAGE_IDS.includes(fio as LineageId);
  if (!out.view && !out.selected && !drawnOnMesh && (known(f) || knownFio)) out.view = 'tree';
  if (out.view !== 'tree') return out;
  // Paths and the royal line exist only on the mesh.
  if (drawnOnMesh) return { ...out, view: 'astrolabe' };
  const focus = out.selected ?? (known(f) ? f : null);
  if (out.selected) out.dossierExpanded = true;
  if (focus && focus !== ID.lourenco) Object.assign(out, { focus, trail: nextTrail(initialState.trail, focus) });
  if (knownFio) out.fio = fio as LineageId;
  return out;
}

/** `opensOn`: the view a bare link opens on this screen, which is the one that needs no `view`. */
export function toUrl(s: AppState, opensOn: View = 'astrolabe'): string {
  const parts: string[] = [];
  if (s.selected) parts.push(`p=${encodeURIComponent(s.selected)}`);
  if (s.pathOpen && s.pathA && s.pathB)
    parts.push(`path=${encodeURIComponent(s.pathA)}..${encodeURIComponent(s.pathB)}`);
  if (s.royal) parts.push('royal=1');
  // Links to a person, a path or the royal line have always opened the Astrolábio.
  if (s.view !== (parts.length ? 'astrolabe' : opensOn)) parts.unshift(`view=${s.view}`);
  if (s.view === 'tree') {
    if (s.focus !== ID.lourenco && s.focus !== s.selected) parts.push(`f=${encodeURIComponent(s.focus)}`);
    if (s.fio) parts.push(`fio=${s.fio}`);
  }
  if (s.verifiedOnly) parts.push('verified=1');
  return parts.length ? `?${parts.join('&')}` : '';
}

/** Phones open a bare link on the Árvore, wider screens on the Astrolábio. */
export const openingView = (phone: boolean): View => (phone ? 'tree' : 'astrolabe');

export function startUrlSync(): () => void {
  const opensOn = openingView(window.matchMedia('(max-width: 767px)').matches);
  const fromUrl = parseUrl(window.location.search);
  const bare = !fromUrl.view && !fromUrl.selected && !fromUrl.pathOpen && !fromUrl.royal;
  useStore.setState({ ...fromUrl, ...(bare ? { view: opensOn } : {}) });
  const stop = useStore.subscribe((s) => {
    const next = toUrl(s, opensOn);
    if (next !== window.location.search)
      window.history.replaceState(null, '', `${window.location.pathname}${next}`);
  });
  return stop;
}
