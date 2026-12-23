import { hasPerson, person } from '../domain/graph';
import { shortName } from '../domain/names';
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

/** A layer over the mesh that the address does not hold, but that «Back» should close. */
const layerOf = (s: AppState): string =>
  s.igniting ? '#acender' : s.pathOpen && !(s.pathA && s.pathB) ? '#tracador' : '';

/** What «Back» returns to. The filters only colour the place one is in. */
const placeOf = (s: AppState): string => toUrl({ ...s, royal: false, verifiedOnly: false }) + layerOf(s);

const SITE = 'Arquivo Matalonga';
export function titleFor(s: AppState): string {
  if (s.view === 'atlas') return `Atlas · ${SITE}`;
  if (s.pathOpen && s.pathA && s.pathB) return `${shortName(s.pathA)} → ${shortName(s.pathB)} · ${SITE}`;
  if (s.selected) return `${shortName(s.selected)} · ${SITE}`;
  return s.view === 'chronos' ? `Cronologia · ${SITE}` : `${SITE} · Malha Genealógica`;
}

/** What an address leaves unsaid. */
const BLANK: Partial<AppState> = {
  view: 'astrolabe',
  selected: null,
  dossierExpanded: false,
  pathOpen: false,
  royal: false,
  igniting: false,
  searchOpen: false,
  legendOpen: false,
};

/** Keeps the address, the page title and the browser's Back and Forward in step with the store. */
export function startUrlSync(): () => void {
  useStore.setState(parseUrl(window.location.search));
  let place = placeOf(useStore.getState());
  let layered = false;
  let restoring = false;
  document.title = titleFor(useStore.getState());

  const write = (s: AppState) => {
    const next = toUrl(s);
    const nextPlace = placeOf(s);
    if (nextPlace === place && next === window.location.search) return;
    const url = `${window.location.pathname}${next}`;
    try {
      // What follows a layer takes its entry, so «Back» never returns to a layer that has closed.
      if (nextPlace === place || layered) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
      place = nextPlace;
      layered = layerOf(s) !== '';
    } catch {
      // Safari allows 100 calls in 30 seconds. The next change writes the address again.
    }
  };

  const unsubscribe = useStore.subscribe((s) => {
    // Back and Forward have already moved the address: writing it again would drop what lies ahead.
    if (!restoring) write(s);
    // After the address, or the entry being left would take the name of the next one.
    const title = titleFor(s);
    if (title !== document.title) document.title = title;
  });

  const restore = () => {
    // «Verificados» is a setting of the reader's, not a place: it stays as it is now.
    const q = new URLSearchParams(window.location.search);
    if (useStore.getState().verifiedOnly) q.set('verified', '1');
    else q.delete('verified');
    restoring = true;
    try {
      useStore.setState({ ...BLANK, ...parseUrl(q.toString()) });
    } finally {
      restoring = false;
    }
    place = placeOf(useStore.getState());
    layered = false;
    write(useStore.getState());
  };
  window.addEventListener('popstate', restore);
  return () => {
    window.removeEventListener('popstate', restore);
    unsubscribe();
  };
}
