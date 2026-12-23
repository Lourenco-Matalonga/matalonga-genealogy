import type { Point } from '../layout/chronos';
import type { AppState } from '../state/store';
import { clamp } from './geometry';

export interface Camera {
  x: number;
  y: number;
  k: number;
}
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface Screen {
  width: number;
  height: number;
  /** Phone layout: dock, bottom sheets and the house strip. */
  mobile: boolean;
  /** A phone on its side: records open in the right-hand corner instead of across the screen. */
  sideways: boolean;
  safeBottom: number;
}

/** Zoom range. The whole mesh fits every phone, upright or sideways, above the minimum. */
export const MIN_ZOOM = 0.03;
export const MAX_ZOOM = 4;

const DOCK = 64;
/** Phone's house strip, under the top bar. */
const STRIP = 54;
/** Height of a half-open record on phones. `--peek` in the stylesheet, checked by a test. */
export const PEEK = 215;
const SIDE_SHEET = 360;
/** Corner taken by the phone's zoom buttons above the dock: four of 44, their frame and its margin. */
export const ZOOM_BAR = { width: 72, height: 204 } as const;
/** Height of the tour's row of controls, and on upright phones of its title card and controls together. */
export const TOUR = { row: 64, phone: 300 } as const;

/** The edges of the screen covered by bars and panels. */
export function insetsFor(s: AppState, { width, height, mobile, sideways, safeBottom }: Screen): Insets {
  if (mobile) {
    if (sideways && s.igniting) return { top: 20, right: 12, bottom: TOUR.row + safeBottom, left: 324 };
    if (sideways && s.selected) return { top: 60, right: SIDE_SHEET + 12, bottom: DOCK + safeBottom, left: 12 };
    const strip = s.view === 'astrolabe' && !s.pathOpen ? STRIP : 0;
    if (s.igniting) return { top: 24, right: 12, bottom: TOUR.phone + safeBottom, left: 12 };
    const sheet = s.selected ? PEEK : s.pathOpen ? height * 0.5 : s.view === 'chronos' ? 88 : 0;
    return { top: s.view === 'chronos' ? 118 : 60 + strip, right: 12, bottom: DOCK + safeBottom + sheet, left: 12 };
  }
  return {
    top: 76,
    right: s.selected ? 416 : 28,
    bottom: s.igniting ? TOUR.row + 32 : s.view === 'chronos' ? 116 : 36,
    left: s.pathOpen ? 412 : s.view === 'astrolabe' && !s.igniting && width >= 1100 ? 316 : 28,
  };
}

/** The closest camera, up to `maxK`, that holds every point and its padding inside the insets. */
export function shotFor(points: readonly Point[], padding: number, maxK: number, screen: Screen, i: Insets): Camera {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) - padding;
  const x1 = Math.max(...xs) + padding;
  const y0 = Math.min(...ys) - padding;
  const y1 = Math.max(...ys) + padding;
  const w = Math.max(screen.width - i.left - i.right, 80);
  const h = Math.max(screen.height - i.top - i.bottom, 80);
  const k = clamp(Math.min(w / (x1 - x0), h / (y1 - y0)), MIN_ZOOM, maxK);
  return {
    k,
    x: i.left + w / 2 - ((x0 + x1) / 2) * k,
    y: i.top + h / 2 - ((y0 + y1) / 2) * k,
  };
}

/** As `shotFor`, for a whole lineage: on phones, nobody may end up under the zoom buttons. */
export function wholeShot(points: readonly Point[], padding: number, maxK: number, screen: Screen, i: Insets): Camera {
  const shot = shotFor(points, padding, maxK, screen, i);
  if (!screen.mobile) return shot;
  const left = screen.width - ZOOM_BAR.width;
  const top = screen.height - DOCK - screen.safeBottom - ZOOM_BAR.height;
  const covered = points.some((p) => p.x * shot.k + shot.x > left && p.y * shot.k + shot.y > top);
  return covered ? shotFor(points, padding, maxK, screen, { ...i, right: ZOOM_BAR.width }) : shot;
}

/**
 * The opening view: Lourenço, Maria Rita and Benedita, everyone up to the grandparents, and the
 * arms setting out. Phones are framed by width; there the height shows two generations more.
 */
export const homeArea = ({ width, mobile }: Screen): readonly [Point, Point] =>
  mobile
    ? [{ x: -470, y: -640 }, { x: 440, y: 500 }]
    : width < 1100
      ? [{ x: -780, y: -860 }, { x: 800, y: 740 }]
      : [{ x: -760, y: -1130 }, { x: 1200, y: 600 }];
