import { create } from 'zustand';
import { hasPerson, person } from '../domain/graph';
import { findKinship } from '../domain/pathfinder';
import { isVerified } from '../domain/provenance';
import type { HouseId } from '../domain/schema';
import { LAST_YEAR } from '../layout/eraScale';

export const VIEWS = ['astrolabe', 'chronos', 'atlas'] as const;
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
  /** «Acender» stands still at one moment. In calm mode it always opens that way. */
  ignitePaused: boolean;
  verifiedOnly: boolean;
  motion: boolean;
  searchOpen: boolean;
  legendOpen: boolean;
  soloHouse: HouseId | null;
  atlasHouse: HouseId;
  scrubYear: number;
  /** Phones default to the vertical era feed; `chart` shows the canvas timeline instead. */
  chronosMode: 'feed' | 'chart';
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
  ignitePaused: false,
  verifiedOnly: false,
  motion: true,
  searchOpen: false,
  legendOpen: false,
  soloHouse: null,
  atlasHouse: 'silva_sanches',
  scrubYear: LAST_YEAR,
  chronosMode: 'feed',
};

const NO_FILTER = { soloHouse: null, royal: false, selected: null, dossierExpanded: false } as const;

export const useStore = create<AppState>()(() => initialState);
const set = useStore.setState;
const get = useStore.getState;

export const actions = {
  setView(view: View, closePath = false) {
    const pathOpen = get().pathOpen && !closePath && view !== 'atlas';
    set({
      view,
      igniting: false,
      legendOpen: false,
      pathOpen,
      ...(view === 'atlas' ? { selected: null, dossierExpanded: false, royal: false } : {}),
      ...(view === 'chronos' && pathOpen ? { chronosMode: 'chart' } : {}),
    });
  },
  select(id: string | null) {
    if (id !== null && !visible(id, get().verifiedOnly)) return;
    set({ selected: id, igniting: false, legendOpen: false, ...(id === null ? { dossierExpanded: false } : {}) });
  },
  /** Select from outside the canvas, where the person's node may be on another view. One change, one step of «Back». */
  reveal(id: string) {
    const { view, verifiedOnly } = get();
    set({
      searchOpen: false,
      ...(view === 'atlas' ? { view: 'astrolabe' } : {}),
      ...(visible(id, verifiedOnly) ? { selected: id, igniting: false, legendOpen: false } : {}),
    });
  },
  openPath(a?: string | null, b?: string | null) {
    const s = get();
    set({
      pathOpen: true,
      igniting: false,
      royal: false,
      soloHouse: null,
      legendOpen: false,
      selected: null,
      dossierExpanded: false,
      ...(s.view === 'atlas' ? { view: 'astrolabe' } : {}),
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
  /** Showing a line or a house clears the selection, so the camera frames all of it. */
  toggleRoyal() {
    set({ ...NO_FILTER, royal: !get().royal, igniting: false, pathOpen: false, legendOpen: false });
  },
  ignite() {
    set({
      view: 'astrolabe',
      igniting: true,
      ignitePaused: !get().motion,
      royal: true,
      selected: null,
      dossierExpanded: false,
      pathOpen: false,
      legendOpen: false,
      searchOpen: false,
      soloHouse: null,
      scrubYear: LAST_YEAR,
    });
  },
  endIgnite() {
    if (get().igniting) set({ igniting: false, royal: true });
  },
  toggleIgnitePause() {
    if (get().igniting) set({ ignitePaused: !get().ignitePaused });
  },
  toggleVerified() {
    const verifiedOnly = !get().verifiedOnly;
    const s = get();
    const selected = visible(s.selected, verifiedOnly) ? s.selected : null;
    set({
      verifiedOnly,
      selected,
      dossierExpanded: selected !== null && s.dossierExpanded,
      pathA: visible(s.pathA, verifiedOnly) ? s.pathA : null,
      pathB: visible(s.pathB, verifiedOnly) ? s.pathB : null,
    });
  },
  toggleMotion() {
    set({ motion: !get().motion });
  },
  setSolo(house: HouseId | null) {
    set({ ...NO_FILTER, soloHouse: get().soloHouse === house ? null : house, pathOpen: false, legendOpen: false });
  },
  /** Everyone again: no house, no royal line, nobody selected. */
  clearFilter() {
    set(NO_FILTER);
  },
  setSearch(open: boolean) {
    set({ searchOpen: open, ...(open ? { igniting: false } : {}) });
  },
  setLegend(open: boolean) {
    set({ legendOpen: open });
  },
  /** Escape closes the topmost layer. */
  dismiss() {
    const s = get();
    if (s.searchOpen) set({ searchOpen: false });
    else if (s.igniting) actions.endIgnite();
    else if (s.legendOpen) set({ legendOpen: false });
    else if (s.dossierExpanded) set({ dossierExpanded: false });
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
