import { create } from 'zustand';
import { hasPerson, ID, person } from '../domain/graph';
import type { LineageId } from '../domain/lineages';
import { findKinship } from '../domain/pathfinder';
import { isVerified } from '../domain/provenance';
import type { HouseId } from '../domain/schema';
import { nextTrail } from '../domain/trail';
import { LAST_YEAR } from '../layout/eraScale';

export const VIEWS = ['tree', 'astrolabe', 'chronos', 'atlas'] as const;
export type View = (typeof VIEWS)[number];

export interface AppState {
  view: View;
  selected: string | null;
  /** Mobile bottom sheet: peek header or full drawer. */
  dossierExpanded: boolean;
  pathOpen: boolean;
  pathA: string | null;
  pathB: string | null;
  royal: boolean;
  igniting: boolean;
  verifiedOnly: boolean;
  motion: boolean;
  searchOpen: boolean;
  legendOpen: boolean;
  soloHouse: HouseId | null;
  atlasHouse: HouseId;
  scrubYear: number;
  /** Phones default to the vertical era feed; `chart` shows the canvas timeline instead. */
  chronosMode: 'feed' | 'chart';
  /** The person at the centre of the Árvore. */
  focus: string;
  /** How the reader got from Lourenço to `focus`; each person is related to the one before. */
  trail: readonly string[];
  /** The Fio de Linhagem open over the Árvore. */
  fio: LineageId | null;
  /** Phone menu. */
  moreOpen: boolean;
}

const visible = (id: string | null, verifiedOnly: boolean): id is string =>
  id !== null && hasPerson(id) && (!verifiedOnly || isVerified(person(id).verification));

export const initialState: AppState = {
  view: 'astrolabe',
  selected: null,
  dossierExpanded: false,
  pathOpen: false,
  pathA: null,
  pathB: null,
  royal: false,
  igniting: false,
  verifiedOnly: false,
  motion: true,
  searchOpen: false,
  legendOpen: false,
  soloHouse: null,
  atlasHouse: 'silva_sanches',
  scrubYear: LAST_YEAR,
  chronosMode: 'feed',
  focus: ID.lourenco,
  trail: [ID.lourenco],
  fio: null,
  moreOpen: false,
};

export const useStore = create<AppState>()(() => initialState);
const set = useStore.setState;
const get = useStore.getState;

const focusOn = (s: Pick<AppState, 'trail'>, id: string): Pick<AppState, 'focus' | 'trail'> => ({
  focus: id,
  trail: nextTrail(s.trail, id),
});
/** The Árvore and the Atlas cover the mesh, so nothing drawn on it can be open there. */
const meshView = (view: View): View => (view === 'atlas' || view === 'tree' ? 'astrolabe' : view);

export const actions = {
  setView(view: View) {
    const s = get();
    set({
      view,
      igniting: false,
      legendOpen: false,
      moreOpen: false,
      ...(view === 'atlas' || view === 'tree'
        ? { selected: null, dossierExpanded: false, pathOpen: false, royal: false }
        : {}),
      // Whoever was selected on the mesh is where the Árvore opens.
      ...(view === 'tree' && s.view !== 'tree' && s.selected ? focusOn(s, s.selected) : {}),
      ...(view === 'tree' ? {} : { fio: null }),
    });
  },
  select(id: string | null) {
    if (id !== null && !visible(id, get().verifiedOnly)) return;
    const s = get();
    set({
      selected: id,
      igniting: false,
      legendOpen: false,
      moreOpen: false,
      ...(id === null ? { dossierExpanded: false } : {}),
      ...(id !== null && s.view === 'tree' ? focusOn(s, id) : {}),
    });
  },
  /** Move the Árvore to a person. An open record follows. */
  focusPerson(id: string) {
    const s = get();
    if (!visible(id, s.verifiedOnly)) return;
    set({ ...focusOn(s, id), ...(s.view === 'tree' && s.selected ? { selected: id } : {}) });
  },
  /** Back along the trail, one person at a time. */
  stepBack() {
    const { trail } = get();
    const previous = trail.at(-2);
    if (previous) actions.focusPerson(previous);
  },
  openFio(id: LineageId) {
    actions.setView('tree');
    set({ fio: id });
  },
  closeFio() {
    set({ fio: null });
  },
  setMore(open: boolean) {
    set({ moreOpen: open, ...(open ? { legendOpen: false } : {}) });
  },
  /** The full record, wherever the reader is. */
  openDossier(id: string) {
    actions.select(id);
    if (get().selected === id) set({ dossierExpanded: true });
  },
  showInAstrolabe(id: string) {
    actions.setView('astrolabe');
    set({ soloHouse: null });
    actions.select(id);
  },
  showInTree(id: string) {
    actions.setView('tree');
    actions.focusPerson(id);
  },
  /** Select from outside the canvas, where the person's node may be on another view. */
  reveal(id: string) {
    const { view } = get();
    set({ searchOpen: false });
    if (view === 'tree') {
      set({ fio: null });
      return actions.focusPerson(id);
    }
    if (view === 'atlas') set({ view: 'astrolabe' });
    actions.select(id);
  },
  openPath(a?: string | null, b?: string | null) {
    const s = get();
    set({
      pathOpen: true,
      igniting: false,
      royal: false,
      soloHouse: null,
      legendOpen: false,
      moreOpen: false,
      fio: null,
      selected: null,
      dossierExpanded: false,
      view: meshView(s.view),
      ...(s.view === 'chronos' ? { chronosMode: 'chart' } : {}),
      pathA: a === undefined ? s.pathA : a,
      pathB: b === undefined ? s.pathB : b,
    });
  },
  setPathEnd(end: 'A' | 'B', id: string | null) {
    set(end === 'A' ? { pathA: id } : { pathB: id });
  },
  swapPath() {
    set({ pathA: get().pathB, pathB: get().pathA });
  },
  closePath() {
    set({ pathOpen: false });
  },
  toggleRoyal() {
    const s = get();
    set({
      view: meshView(s.view),
      royal: !s.royal,
      igniting: false,
      pathOpen: false,
      soloHouse: null,
      fio: null,
      legendOpen: false,
    });
  },
  ignite() {
    set({
      view: 'astrolabe',
      igniting: true,
      royal: true,
      selected: null,
      dossierExpanded: false,
      pathOpen: false,
      legendOpen: false,
      moreOpen: false,
      fio: null,
      searchOpen: false,
      soloHouse: null,
      scrubYear: LAST_YEAR,
    });
  },
  endIgnite() {
    if (get().igniting) set({ igniting: false, royal: true });
  },
  toggleVerified() {
    const verifiedOnly = !get().verifiedOnly;
    const s = get();
    set({
      verifiedOnly,
      selected: visible(s.selected, verifiedOnly) ? s.selected : null,
      pathA: visible(s.pathA, verifiedOnly) ? s.pathA : null,
      pathB: visible(s.pathB, verifiedOnly) ? s.pathB : null,
      ...(s.trail.every((id) => visible(id, verifiedOnly)) ? {} : focusOn({ trail: [] }, ID.lourenco)),
    });
  },
  toggleMotion() {
    set({ motion: !get().motion });
  },
  setSolo(house: HouseId | null) {
    const s = get();
    set({
      view: meshView(s.view),
      soloHouse: s.soloHouse === house ? null : house,
      royal: false,
      pathOpen: false,
      selected: null,
      dossierExpanded: false,
      fio: null,
      legendOpen: false,
    });
  },
  /** Everyone again: no house, no royal line. */
  clearFilter() {
    set({ soloHouse: null, royal: false, selected: null, dossierExpanded: false });
  },
  setSearch(open: boolean) {
    set({ searchOpen: open, ...(open ? { igniting: false } : {}) });
  },
  setLegend(open: boolean) {
    set({ legendOpen: open, ...(open ? { moreOpen: false } : {}) });
  },
  /** Escape closes the topmost layer. */
  dismiss() {
    const s = get();
    if (s.moreOpen) set({ moreOpen: false });
    else if (s.fio) set({ fio: null });
    else if (s.searchOpen) set({ searchOpen: false });
    else if (s.igniting) actions.endIgnite();
    else if (s.legendOpen) set({ legendOpen: false });
    // The Árvore has no half-open record to fall back to.
    else if (s.dossierExpanded && s.view !== 'tree') set({ dossierExpanded: false });
    else if (s.selected) actions.select(null);
    else if (s.pathOpen) set({ pathOpen: false });
    else if (s.royal) set({ royal: false });
    else if (s.soloHouse) set({ soloHouse: null });
  },
};

export const activeKinship = (s: AppState) =>
  s.pathOpen && s.pathA && s.pathB && s.pathA !== s.pathB
    ? findKinship(s.pathA, s.pathB, s.verifiedOnly)
    : null;
