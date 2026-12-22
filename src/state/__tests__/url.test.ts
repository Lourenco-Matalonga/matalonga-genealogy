import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ID, people } from '../../domain/graph';
import { LINEAGE_IDS } from '../../domain/lineages';
import { nextTrail } from '../../domain/trail';
import { initialState, type AppState } from '../store';
import { openingView, parseUrl, toUrl } from '../url';

const id = fc.constantFrom(...people.map((p) => p.id));
const treeAt = (focus: string, over: Partial<AppState> = {}): AppState => ({
  ...initialState,
  view: 'tree',
  focus,
  trail: nextTrail(initialState.trail, focus),
  ...over,
});

describe('árvore links', () => {
  it('writes f and fio', () => {
    expect(toUrl(treeAt(ID.fernanda, { fio: 'carlos-magno' }))).toBe('?view=tree&f=g_32345&fio=carlos-magno');
    expect(toUrl(treeAt(ID.lourenco))).toBe('?view=tree');
  });
  it('round-trips any person, thread and open record, on phones and on wide screens', async () => {
    await fc.assert(
      fc.property(id, fc.option(fc.constantFrom(...LINEAGE_IDS)), fc.boolean(), fc.boolean(), (focus, fio, open, phone) => {
        const opensOn = openingView(phone);
        const s = treeAt(focus, { fio, selected: open ? focus : null, dossierExpanded: open });
        const url = toUrl(s, opensOn);
        const bare = { ...initialState, view: opensOn };
        expect({ ...bare, ...parseUrl(url) }).toEqual(s);
        // A link copied on one kind of screen says the same on the other, unless it is empty.
        if (url) expect({ ...initialState, ...parseUrl(url) }).toEqual(s);
      }),
    );
  });
  it('opens f or fio alone on the Árvore', () => {
    expect(parseUrl(`?f=${ID.karin}`)).toMatchObject({ view: 'tree', focus: ID.karin });
    expect(parseUrl('?fio=convergencia')).toEqual({ view: 'tree', fio: 'convergencia' });
  });
  it('ignores unknown or hidden people and threads', () => {
    expect(parseUrl('?f=nobody&fio=toString')).toEqual({});
    expect(parseUrl('?view=tree&f=ctx_terrassa_matalonga&verified=1')).toEqual({ view: 'tree', verifiedOnly: true });
  });
});

describe('opening view', () => {
  it('is the Árvore on phones and the Astrolábio elsewhere, written only when it differs', () => {
    expect([openingView(true), openingView(false)]).toEqual(['tree', 'astrolabe']);
    expect(toUrl(initialState, 'astrolabe')).toBe('');
    expect(toUrl(initialState, 'tree')).toBe('?view=astrolabe');
    expect(toUrl(treeAt(ID.lourenco), 'tree')).toBe('');
  });
  it('keeps every earlier link on the Astrolábio', () => {
    for (const link of [`?p=${ID.karin}`, `?path=${ID.lourenco}..${ID.karin}`, '?royal=1', '?view=astrolabe']) {
      const { view = 'astrolabe' } = parseUrl(link);
      expect(view, link).toBe('astrolabe');
    }
    expect(parseUrl(`?view=tree&path=${ID.lourenco}..${ID.karin}`).view).toBe('astrolabe');
  });
});
