import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ID, people } from '../../domain/graph';
import { presets } from '../../domain/presets';
import { actions, initialState, useStore, VIEWS, type AppState } from '../store';
import { parseUrl, startUrlSync, titleFor, toUrl } from '../url';

const CONTEXT = 'ctx_terrassa_matalonga';
const state = () => useStore.getState();
beforeEach(() => useStore.setState(initialState, true));

describe('url state', () => {
  it('writes the documented format', () => {
    expect(toUrl({ ...initialState, view: 'chronos', selected: ID.fernanda, verifiedOnly: true })).toBe(
      '?view=chronos&p=g_32345&verified=1',
    );
    expect(toUrl({ ...initialState, pathOpen: true, pathA: ID.lourenco, pathB: ID.charlemagne })).toBe(
      '?path=g_4140463..g_33165',
    );
    expect(toUrl({ ...initialState, royal: true })).toBe('?royal=1');
  });
  it('opens a shared link to each person the update added', () => {
    for (const id of [ID.guilhermeI, ID.jaimeII, ID.albuquerque, ID.karin, ID.arnulf, ID.wifredo, ID.rollo])
      expect(parseUrl(`?p=${id}&verified=1`)).toEqual({ selected: id, verifiedOnly: true });
  });
  it('round-trips any shareable state', async () => {
    const id = fc.constantFrom(...people.map((p) => p.id));
    await fc.assert(
      fc.property(
        fc.constantFrom(...VIEWS),
        fc.option(id),
        fc.option(fc.tuple(id, id)),
        fc.boolean(),
        (view, selected, path, royal) => {
          // The Atlas has no record, path or royal line, and a path on the timeline needs the chart.
          const s: AppState =
            view === 'atlas'
              ? { ...initialState, view }
              : {
                  ...initialState,
                  view,
                  selected,
                  royal: royal && !path,
                  ...(path ? { pathOpen: true, pathA: path[0], pathB: path[1] } : {}),
                  ...(path && view === 'chronos' ? { chronosMode: 'chart' } : {}),
                };
          expect({ ...initialState, ...parseUrl(toUrl(s)) }).toEqual(s);
        },
      ),
    );
  });
  it('opens a path on the timeline as the chart, since the era feed would hide it', () => {
    const path = `path=${ID.lourenco}..${ID.charlemagne}`;
    expect(parseUrl(`?view=chronos&${path}`)).toMatchObject({ view: 'chronos', pathOpen: true, chronosMode: 'chart' });
    expect(parseUrl('?view=chronos')).toEqual({ view: 'chronos' });
    expect(parseUrl(`?${path}`)).not.toHaveProperty('chronosMode');
  });
  it('never opens a record, a path or the royal line over the Atlas', () => {
    expect(parseUrl(`?view=atlas&p=${ID.dinis}`)).toEqual({ view: 'atlas' });
    expect(parseUrl(`?view=atlas&path=${ID.lourenco}..${ID.dinis}&royal=1&verified=1`)).toEqual({ view: 'atlas', verifiedOnly: true });
  });
  it('ignores unknown or hidden values', () => {
    expect(parseUrl('?view=nope&p=__proto__&path=x..y&royal=yes')).toEqual({});
    expect(parseUrl(`?p=${CONTEXT}&verified=1`)).toEqual({ verifiedOnly: true });
  });
});

/** The parts of a browser's session history that the sync uses. */
function fakeBrowser(search = '') {
  const location = { search, pathname: '/' };
  const entries = [search];
  /** What the browser's history list would call each entry: its title when it was last on screen. */
  const names: string[] = [];
  let at = 0;
  const listeners = new Set<() => void>();
  const browser = { location, entries, names, listeners, refuse: false, title: () => document.title, go };
  const write = (url: string) => {
    if (browser.refuse) throw new Error('SecurityError: more than 100 calls in 30 seconds');
    entries[at] = location.search = url.slice(1);
  };
  function go(delta: number) {
    names[at] = document.title;
    at += delta;
    location.search = entries[at]!;
    for (const f of listeners) f();
  }
  vi.stubGlobal('document', { title: '' });
  vi.stubGlobal('window', {
    location,
    history: {
      replaceState: (_: unknown, __: string, url: string) => write(url),
      pushState: (_: unknown, __: string, url: string) => {
        names[at] = document.title;
        if (!browser.refuse) entries.length = ++at;
        write(url);
      },
    },
    addEventListener: (type: string, f: () => void) => type === 'popstate' && listeners.add(f),
    removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  });
  return browser;
}

describe('browser history', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    vi.unstubAllGlobals();
  });
  it('adds an entry for each place, and none for a filter', () => {
    const { entries } = fakeBrowser();
    stop = startUrlSync();
    actions.select(ID.dinis);
    actions.toggleVerified();
    actions.setView('chronos');
    actions.toggleVerified();
    expect(entries).toEqual(['', `?p=${ID.dinis}&verified=1`, `?view=chronos&p=${ID.dinis}`]);
    actions.openPath(ID.lourenco, ID.charlemagne);
    actions.swapPath();
    actions.closePath();
    expect(entries.slice(3)).toEqual([
      `?view=chronos&path=${ID.lourenco}..${ID.charlemagne}`,
      `?view=chronos&path=${ID.charlemagne}..${ID.lourenco}`,
      '?view=chronos',
    ]);
  });
  it('restores each place on Back and Forward without writing a new entry', () => {
    const browser = fakeBrowser();
    stop = startUrlSync();
    actions.select(ID.dinis);
    actions.openPath(ID.lourenco, ID.charlemagne);
    actions.setView('atlas');
    const all = [...browser.entries];
    expect(all).toHaveLength(4);
    browser.go(-1);
    expect(state()).toMatchObject({ view: 'astrolabe', pathOpen: true, pathA: ID.lourenco, pathB: ID.charlemagne });
    browser.go(-1);
    expect(state()).toMatchObject({ selected: ID.dinis, pathOpen: false });
    browser.go(-1);
    expect(state()).toMatchObject({ view: 'astrolabe', selected: null, pathOpen: false });
    browser.go(3);
    expect(state()).toMatchObject({ view: 'atlas', selected: null, pathOpen: false });
    expect(browser.entries).toEqual(all);
    // A new place from the middle of the history replaces what lay ahead.
    browser.go(-2);
    actions.select(ID.charlemagne);
    expect(browser.entries).toEqual(['', `?p=${ID.dinis}`, `?p=${ID.charlemagne}`]);
  });
  it('takes one step for one action: from the Atlas to a person and back', () => {
    const browser = fakeBrowser('?view=atlas');
    stop = startUrlSync();
    actions.reveal(ID.dinis);
    expect(browser.entries).toEqual(['?view=atlas', `?p=${ID.dinis}`]);
    browser.go(-1);
    expect(state()).toMatchObject({ view: 'atlas', selected: null });
    actions.openPath(ID.lourenco, ID.dinis);
    actions.setView('chronos', true);
    expect(browser.entries).toEqual(['?view=atlas', `?path=${ID.lourenco}..${ID.dinis}`, '?view=chronos']);
  });
  it('ends «Acender» when leaving it by Back', () => {
    const browser = fakeBrowser(`?p=${ID.dinis}`);
    stop = startUrlSync();
    actions.ignite();
    browser.go(-1);
    expect(state()).toMatchObject({ igniting: false, royal: false, selected: ID.dinis });
  });
  it('names the page after what it shows', () => {
    const browser = fakeBrowser(`?p=${ID.charlemagne}`);
    stop = startUrlSync();
    expect(browser.title()).toBe('Carlos Magno · Arquivo Matalonga');
    actions.setView('atlas');
    expect(browser.title()).toBe('Atlas · Arquivo Matalonga');
    actions.setView('chronos');
    expect(browser.title()).toBe('Cronologia · Arquivo Matalonga');
    browser.go(-2);
    expect(browser.title()).toBe('Carlos Magno · Arquivo Matalonga');
    expect(titleFor(initialState)).toBe('Arquivo Matalonga · Malha Genealógica');
    expect(titleFor({ ...initialState, pathOpen: true, pathA: ID.dinis, pathB: ID.charlemagne })).toBe('D. Dinis → Carlos Magno · Arquivo Matalonga');
  });
  it('names each entry after its own page, not the next one', () => {
    const { names } = fakeBrowser();
    stop = startUrlSync();
    actions.select(ID.charlemagne);
    actions.setView('chronos');
    actions.setView('atlas');
    actions.setView('astrolabe');
    expect(names).toEqual([
      'Arquivo Matalonga · Malha Genealógica',
      'Carlos Magno · Arquivo Matalonga',
      'Carlos Magno · Arquivo Matalonga',
      'Atlas · Arquivo Matalonga',
    ]);
  });
  it('closes «Acender» and an empty Traçador on Back, instead of leaving the site', () => {
    for (const open of [actions.ignite, () => actions.openPath(null, null), () => actions.openPath(ID.lourenco, null)]) {
      useStore.setState(initialState, true);
      const browser = fakeBrowser();
      stop = startUrlSync();
      open();
      expect(browser.entries).toHaveLength(2);
      browser.go(-1);
      expect(state()).toMatchObject({ igniting: false, pathOpen: false, royal: false });
      stop();
    }
  });
  it('gives the entry of a layer to what follows it', () => {
    const browser = fakeBrowser();
    stop = startUrlSync();
    actions.openPath(null, null);
    actions.setPathEnd('A', ID.lourenco);
    actions.setPathEnd('B', ID.dinis);
    expect(browser.entries).toEqual(['', `?path=${ID.lourenco}..${ID.dinis}`]);
    actions.ignite();
    actions.endIgnite();
    actions.select(ID.dinis);
    expect(browser.entries.slice(2)).toEqual(['?royal=1', `?p=${ID.dinis}&royal=1`]);
  });
  it('keeps «Verificados» as the reader last set it', () => {
    const browser = fakeBrowser();
    stop = startUrlSync();
    actions.toggleVerified();
    actions.setView('chronos');
    actions.toggleVerified();
    browser.go(-1);
    expect(state()).toMatchObject({ view: 'astrolabe', verifiedOnly: false });
    expect(browser.location.search).toBe('');
    actions.toggleVerified();
    browser.go(1);
    expect(state()).toMatchObject({ view: 'chronos', verifiedOnly: true });
    expect(browser.location.search).toBe('?view=chronos&verified=1');
  });
  it('stops listening when stopped', () => {
    const { listeners } = fakeBrowser();
    startUrlSync()();
    expect(listeners.size).toBe(0);
  });
});

describe('url sync', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('survives Safari refusing to write the address, and catches up on the next change', () => {
    const browser = fakeBrowser();
    browser.refuse = true;
    const stop = startUrlSync();
    const later = vi.fn();
    const unsubscribe = useStore.subscribe(later);
    expect(() => actions.select(ID.dinis)).not.toThrow();
    expect(later).toHaveBeenCalledOnce();
    browser.refuse = false;
    actions.setView('chronos');
    expect(browser.location.search).toBe(`?view=chronos&p=${ID.dinis}`);
    unsubscribe();
    stop();
  });
});

describe('path on the timeline', () => {
  it('always shows on the chart, whichever opens first', () => {
    actions.openPath(ID.lourenco, ID.dinis);
    actions.setView('chronos');
    expect(state()).toMatchObject({ pathOpen: true, chronosMode: 'chart' });
    useStore.setState(initialState, true);
    actions.setView('chronos');
    expect(state().chronosMode).toBe('feed');
    actions.openPath(ID.lourenco, ID.dinis);
    expect(state().chronosMode).toBe('chart');
  });
});

describe('opening view', () => {
  it('is the Astrolábio, and a bare state leaves the address clean', () => {
    expect(VIEWS).toEqual(['astrolabe', 'chronos', 'atlas']);
    expect(initialState.view).toBe('astrolabe');
    expect(parseUrl('')).toEqual({});
    expect(toUrl(initialState)).toBe('');
  });
  it('still opens links shared from the version with the Árvore', () => {
    expect(parseUrl(`?view=tree&f=${ID.karin}&fio=carlos-magno`)).toEqual({});
    expect(parseUrl(`?view=tree&p=${ID.karin}`)).toEqual({ selected: ID.karin });
  });
});

describe('house and royal filters', () => {
  it('replace each other and clear the selection, so the whole line is framed', () => {
    actions.select(ID.joana);
    actions.setSolo('sousa_lopes');
    expect(state()).toMatchObject({ soloHouse: 'sousa_lopes', royal: false, selected: null });
    actions.select(ID.joana);
    actions.toggleRoyal();
    expect(state()).toMatchObject({ soloHouse: null, royal: true, selected: null });
    actions.setSolo('matalonga');
    expect(state()).toMatchObject({ soloHouse: 'matalonga', royal: false });
    actions.setSolo('matalonga');
    expect(state()).toEqual(initialState);
  });
  it('«Tudo» clears them all', () => {
    actions.toggleRoyal();
    actions.select(ID.dinis);
    actions.clearFilter();
    expect(state()).toEqual(initialState);
  });
});

describe('verified only', () => {
  it('clears heritage context from every selection and refuses new ones', () => {
    actions.select(CONTEXT);
    useStore.setState({ pathA: CONTEXT, pathB: ID.lourenco });
    actions.toggleVerified();
    expect(state()).toMatchObject({ verifiedOnly: true, selected: null, pathA: null, pathB: ID.lourenco });
    actions.select(CONTEXT);
    expect(state().selected).toBeNull();
  });
  it('closes the sheet of a record it clears, and leaves any other as it was', () => {
    useStore.setState({ selected: CONTEXT, dossierExpanded: true });
    actions.toggleVerified();
    expect(state()).toMatchObject({ selected: null, dossierExpanded: false });
    useStore.setState({ ...initialState, selected: ID.dinis, dossierExpanded: true });
    actions.toggleVerified();
    expect(state()).toMatchObject({ selected: ID.dinis, dossierExpanded: true });
  });
});

describe('path presets', () => {
  it('stay reachable by shared link with only verified links shown', () => {
    for (const { a, b, label } of presets(false))
      expect(parseUrl(`?path=${a}..${b}&verified=1`), label).toMatchObject({ pathOpen: true, pathA: a, pathB: b });
  });
});

describe('«Acender»', () => {
  it('plays by itself, or opens paused in calm mode', () => {
    actions.ignite();
    expect(state()).toMatchObject({ igniting: true, ignitePaused: false });
    actions.toggleIgnitePause();
    expect(state()).toMatchObject({ igniting: true, ignitePaused: true });
    actions.endIgnite();
    actions.toggleIgnitePause();
    expect(state().ignitePaused).toBe(true);
    actions.ignite();
    expect(state().ignitePaused).toBe(false);
    useStore.setState({ ...initialState, motion: false });
    actions.ignite();
    expect(state()).toMatchObject({ igniting: true, ignitePaused: true });
  });
});

describe('escape', () => {
  it('stops Ignite and keeps the royal line lit, then clears it', () => {
    actions.ignite();
    expect(state()).toMatchObject({ igniting: true, view: 'astrolabe' });
    actions.dismiss();
    expect(state()).toMatchObject({ igniting: false, royal: true });
    actions.dismiss();
    expect(state().royal).toBe(false);
  });
});
