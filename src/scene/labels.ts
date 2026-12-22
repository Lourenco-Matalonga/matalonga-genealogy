import type { Point } from '../layout/chronos';
import { clamp } from './geometry';

export type Box = readonly [left: number, top: number, right: number, bottom: number];
export interface Disc {
  x: number;
  y: number;
  r: number;
}
export type Obstacle = { box: Box } | { disc: Disc };

export interface LabelCandidate {
  id: string;
  /** Screen position and radius of the person's disc. */
  x: number;
  y: number;
  r: number;
  /** Size of the pill. */
  w: number;
  h: number;
  score: number;
  /** Distance kept from the rim, and above it, where a crown may sit. */
  gap: number;
  gapAbove?: number;
  /** Anchor used last frame, tried first so labels do not hop around. */
  anchor?: number;
  /** How many wider rings of anchors to try before giving up. */
  reach?: number;
  /** Always placed: if every ring is taken, at the nearest free spot. */
  pinned?: boolean;
}
export interface PlacedLabel {
  id: string;
  box: Box;
  anchor: number;
  /** From the rim to the pill, when the two are not next to each other. */
  leader: readonly [Point, Point] | null;
}
export interface Viewport {
  width: number;
  height: number;
}

/** Eight anchors: below, above, right, left, then the diagonals. */
export const ANCHORS: readonly (readonly [dx: number, dy: number])[] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];
/** Clear space kept around every pill. */
const MARGIN = 2;
const RING_STEP = 16;
/** A pill further than this from its disc gets a leader. */
const LEADER_FROM = 8;
const SEARCH_STEP = 12;

export const boxesOverlap = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const nearestIn = (b: Box, p: Point): Point => ({ x: clamp(p.x, b[0], b[2]), y: clamp(p.y, b[1], b[3]) });
export function boxHitsDisc(b: Box, d: Disc): boolean {
  const n = nearestIn(b, d);
  return Math.hypot(n.x - d.x, n.y - d.y) < d.r;
}

const CELL = 72;
/** Uniform grid, so each test only looks at what is nearby. */
class Occupied {
  private readonly cells = new Map<number, Obstacle[]>();

  private each(b: Box, visit: (key: number) => boolean | void): boolean {
    for (let cx = Math.floor(b[0] / CELL); cx <= Math.floor(b[2] / CELL); cx++)
      for (let cy = Math.floor(b[1] / CELL); cy <= Math.floor(b[3] / CELL); cy++)
        if (visit(cx * 4099 + cy)) return true;
    return false;
  }
  add(o: Obstacle): void {
    const bounds: Box = 'box' in o ? o.box : [o.disc.x - o.disc.r, o.disc.y - o.disc.r, o.disc.x + o.disc.r, o.disc.y + o.disc.r];
    this.each(bounds, (key) => {
      const cell = this.cells.get(key);
      if (cell) cell.push(o);
      else this.cells.set(key, [o]);
    });
  }
  hits(b: Box): boolean {
    return this.each(b, (key) =>
      this.cells.get(key)?.some((o) => ('box' in o ? boxesOverlap(b, o.box) : boxHitsDisc(b, o.disc))),
    );
  }
}

function boxAt(c: LabelCandidate, anchor: number, ring: number): Box {
  const [dx, dy] = ANCHORS[anchor]!;
  const diagonal = dx !== 0 && dy !== 0 ? 0.72 : 1;
  const away = (c.r + (dy < 0 ? (c.gapAbove ?? c.gap) : c.gap)) * diagonal + ring * RING_STEP;
  const cx = c.x + dx * (away + c.w / 2);
  const cy = c.y + dy * (away + c.h / 2);
  return [cx - c.w / 2, cy - c.h / 2, cx + c.w / 2, cy + c.h / 2];
}

function leaderTo(c: LabelCandidate, box: Box): PlacedLabel['leader'] {
  const to = nearestIn(box, c);
  const d = Math.hypot(to.x - c.x, to.y - c.y);
  if (d - c.r <= LEADER_FROM) return null;
  const rim = (c.r + 2) / d;
  return [{ x: c.x + (to.x - c.x) * rim, y: c.y + (to.y - c.y) * rim }, to];
}

/** Every pill position on a coarse lattice, nearest to the person first. */
function nearestFree(c: LabelCandidate, view: Viewport, free: (b: Box) => boolean): Box | null {
  const spots: { d: number; box: Box }[] = [];
  for (let x = MARGIN; x + c.w <= view.width - MARGIN; x += SEARCH_STEP)
    for (let y = MARGIN; y + c.h <= view.height - MARGIN; y += SEARCH_STEP)
      spots.push({ d: Math.hypot(x + c.w / 2 - c.x, y + c.h / 2 - c.y), box: [x, y, x + c.w, y + c.h] });
  spots.sort((a, b) => a.d - b.d);
  return spots.find((s) => free(s.box))?.box ?? null;
}

/**
 * Places name pills, best score first. No pill ever covers another pill, a person's disc or an
 * obstacle. A label with nowhere to go is left out, unless it is pinned.
 */
export function placeLabels(
  candidates: readonly LabelCandidate[],
  obstacles: readonly Obstacle[],
  view: Viewport,
): PlacedLabel[] {
  const occupied = new Occupied();
  for (const o of obstacles) occupied.add(o);
  const out: PlacedLabel[] = [];
  const inside = (b: Box) =>
    b[0] >= MARGIN && b[1] >= MARGIN && b[2] <= view.width - MARGIN && b[3] <= view.height - MARGIN;
  const free = (b: Box) => inside(b) && !occupied.hits([b[0] - MARGIN, b[1] - MARGIN, b[2] + MARGIN, b[3] + MARGIN]);

  const ranked = [...candidates].sort(
    (a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || b.score - a.score || (a.id < b.id ? -1 : 1),
  );
  for (const c of ranked) {
    const order = [...new Set([c.anchor ?? 0, ...ANCHORS.keys()])];
    let found: { box: Box; anchor: number } | null = null;
    for (let ring = 0; ring <= (c.reach ?? 0) && !found; ring++)
      for (const anchor of order) {
        const box = boxAt(c, anchor, ring);
        if (!free(box)) continue;
        found = { box, anchor };
        break;
      }
    if (!found && c.pinned) {
      const box = nearestFree(c, view, free);
      if (box) found = { box, anchor: order[0]! };
    }
    if (!found) continue;
    occupied.add({ box: found.box });
    out.push({ id: c.id, ...found, leader: leaderTo(c, found.box) });
  }
  return out;
}
