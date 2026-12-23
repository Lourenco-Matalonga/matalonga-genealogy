import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ID, people } from '../../domain/graph';
import { PRESETS } from '../../domain/presets';
import { actions, initialState, useStore, VIEWS, type AppState } from '../store';
import { parseUrl, startUrlSync, toUrl } from '../url';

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

describe('url sync', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('survives Safari refusing to write the address, and catches up on the next change', () => {
    const location = { search: '', pathname: '/' };
    let refuse = true;
    vi.stubGlobal('window', {
      location,
      history: {
        replaceState: (_: unknown, __: string, url: string) => {
          if (refuse) throw new Error('SecurityError: more than 100 calls in 30 seconds');
          location.search = url.slice(1);
        },
      },
    });
    const stop = startUrlSync();
    const later = vi.fn();
    const unsubscribe = useStore.subscribe(later);
    expect(() => actions.select(ID.dinis)).not.toThrow();
    expect(later).toHaveBeenCalledOnce();
    refuse = false;
    actions.setView('chronos');
    expect(location.search).toBe(`?view=chronos&p=${ID.dinis}`);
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
    for (const { a, b, label } of PRESETS)
      expect(parseUrl(`?path=${a}..${b}&verified=1`), label).toMatchObject({ pathOpen: true, pathA: a, pathB: b });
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
