import type { LonLat, RegionId } from '../domain/origins';
import type { Point } from './chronos';

/** Map units: a tenth of a degree of latitude, with longitude narrowed as it is at 43° north. */
const NARROWING = 0.73;
export const project = ([lon, lat]: LonLat): Point => ({ x: lon * NARROWING * 10, y: -lat * 10 });

export type MapView = 'europa' | 'portugal';
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}
const frame = (west: number, north: number, east: number, south: number): Frame => {
  const a = project([west, north]);
  const b = project([east, south]);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
};
/** The part of the map always in view. Wider screens show the coast beyond it. */
export const FRAMES: Record<MapView, Frame> = {
  europa: frame(-10.9, 53.3, 13.1, 35.1),
  portugal: frame(-12.05, 42.5, -4.05, 36.65),
};

export type LabelSide = 'above' | 'below' | 'left' | 'right';
export interface Pin {
  at: LonLat;
  label: LabelSide;
}

/** Portugal as one pin on the Europe view, where its regions would lie on top of each other. */
export const PORTUGAL_PIN: Pin = { at: [-8.2, 39.7], label: 'below' };
/** Where each region's pin stands. Those too close to their neighbours stand aside, joined to the place by a line. */
export const PINS: Record<RegionId, Pin> = {
  barcelona: { at: [2.1, 41.5], label: 'right' },
  aragao: { at: [-1.2, 41.65], label: 'below' },
  castela_leao: { at: [-4.9, 41], label: 'above' },
  aquitania: { at: [0.2, 45.4], label: 'left' },
  franca: { at: [3.4, 47.9], label: 'left' },
  normandia: { at: [0.4, 49.3], label: 'left' },
  inglaterra: { at: [-1.2, 52], label: 'below' },
  austrasia: { at: [6.2, 49.6], label: 'left' },
  alemanha: { at: [9.8, 50.2], label: 'above' },
  italia: { at: [9.2, 45.2], label: 'below' },
  // Off the map: the pin stands in the Tyrrhenian Sea, at the edge nearest to Constantinople.
  bizancio: { at: [12.1, 39.8], label: 'left' },
  // Off the map: the pins stand at the northern edge, below Oslo, and at the eastern one, towards Kiev.
  nordicos: { at: [10.2, 52.6], label: 'left' },
  leste_europeu: { at: [12.1, 48.3], label: 'left' },
  minho: { at: [-8.3, 42.08], label: 'right' },
  famalicao: { at: [-7.15, 41.45], label: 'right' },
  porto: { at: [-9.75, 41.1], label: 'left' },
  coimbra: { at: [-8.05, 40.22], label: 'right' },
  lisboa: { at: [-9.14, 38.72], label: 'below' },
  // Off the map: the pin stands in the Atlantic, at the edge nearest to Brazil.
  bahia: { at: [-9.1, 36.4], label: 'right' },
};

/** Curved line between two places, bowed to the north. `lane` separates the houses that share a route. */
export function arc(from: LonLat, to: LonLat, lane: number): string {
  const a = project(from);
  const b = project(to);
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const side = dx > 0 ? 1 : -1;
  const bow = 0.17 + lane * 0.09;
  const cx = (a.x + b.x) / 2 + dy * bow * side;
  const cy = (a.y + b.y) / 2 - dx * bow * side;
  const f = (n: number) => n.toFixed(1);
  return `M${f(a.x)} ${f(a.y)}Q${f(cx)} ${f(cy)} ${f(b.x)} ${f(b.y)}`;
}

/** Hand-drawn outlines, a point about every 60 km: "lon lat, lon lat…". A schematic, not a chart. */
const OUTLINES = {
  continent:
    '-1.5 43.5,-2 43.33,-3 43.4,-3.8 43.48,-5.3 43.55,-5.85 43.66,-7 43.55,-7.7 43.79,-8.35 43.4,-9.1 43.16,-9.27 42.88,-8.9 42.5,-8.85 42.1,' +
    '-8.87 41.87,-8.82 41.55,-8.68 41.15,-8.66 40.9,-8.8 40.55,-8.9 40.17,-9.03 39.75,-9.1 39.55,-9.4 39.36,-9.35 39.1,-9.43 38.95,-9.5 38.78,-9.4 38.69,' +
    '-9.15 38.68,-9 38.78,-9.05 38.65,-9.25 38.62,-9.2 38.42,-8.9 38.5,-8.78 38.35,-8.88 37.95,-8.8 37.6,-9 37.02,-8.67 37.1,-8.2 37.08,-7.9 36.97,-7.4 37.17,' +
    '-6.95 37.15,-6.4 36.8,-6.3 36.52,-6.03 36.18,-5.6 36,-5.35 36.15,-4.42 36.7,-3.5 36.72,-2.75 36.7,-2.46 36.83,-2.19 36.72,-1.6 37.4,-0.98 37.58,' +
    '-0.69 37.63,-0.6 38.15,0.23 38.73,-0.32 39.45,0.03 39.98,0.5 40.55,0.87 40.72,1.25 41.11,2.18 41.38,2.8 41.67,3.2 41.95,3.32 42.32,3.04 42.7,' +
    '3.1 43.15,3.7 43.4,4.6 43.35,5.35 43.28,5.95 43.05,6.7 43.2,7.27 43.69,8.2 44,8.93 44.4,9.85 44.05,10.3 43.54,10.5 42.93,11.1 42.4,12.23 41.75,13.5 41.22,' +
    '14.25 40.83,15 40.1,15.7 40,16.1 38.8,15.7 38,16.5 38.4,17.1 39,16.6 39.7,17 40.4,18.4 39.9,18.5 40.2,17 41.1,16.1 41.7,16 41.95,15.2 41.93,14.2 42.47,' +
    '13.5 43.6,12.57 44.07,12.35 44.6,12.5 44.95,12.35 45.45,13.1 45.65,13.7 45.65,13.5 45.1,13.85 44.8,14.4 45.3,15.2 44.3,16.4 43.5,18 42.6,19.4 41.8,19.4 40.5,' +
    '24 38,24 57,21 57,21 55.3,19.8 54.4,18.6 54.6,16.5 54.4,14.3 53.95,13.4 54.6,12.1 54.15,10.9 53.95,10.2 54.4,9.6 55,10.3 56.5,10.6 57.7,8.2 57,8.1 55.6,' +
    '8.6 54.9,8.8 54.3,8.9 53.9,8.3 53.6,7.1 53.5,5.4 53.2,4.75 52.95,4.2 52.05,3.6 51.5,2.9 51.22,1.85 50.96,1.57 50.7,1.5 50.2,1.08 49.93,0.1 49.5,-0.3 49.3,' +
    '-1.15 49.37,-1.27 49.7,-1.95 49.72,-1.6 49.1,-1.55 48.65,-2 48.67,-3 48.85,-4 48.72,-4.77 48.4,-4.4 48.25,-4.73 48.04,-4.37 47.8,-3.4 47.7,-3 47.48,' +
    '-2.2 47.25,-2.1 46.9,-1.8 46.5,-1.2 46.15,-1.15 45.5,-1.25 44.65',
  britain:
    '-5.7 50.07,-5.2 49.96,-4.1 50.33,-3.65 50.22,-3.4 50.6,-2.45 50.52,-1.3 50.65,0.25 50.74,0.97 50.91,1.4 51.15,1.4 51.38,0.6 51.48,1.2 51.8,1.76 52.48,' +
    '1.3 52.93,0.4 52.9,0.1 53.2,0.1 53.6,-0.1 54.1,-1.2 54.65,-1.4 55,-2 55.8,-3.2 55.98,-2.6 56.3,-2.05 57.15,-1.8 57.6,-3.9 57.6,-3.1 58.6,-5 58.6,-5.8 57.3,' +
    '-5.6 56.3,-5.7 55.35,-4.7 55.6,-5 54.7,-3.5 54.9,-3.6 54.5,-2.9 54.1,-3.05 53.4,-4.5 53.35,-4.6 52.8,-4.1 52.6,-4.2 52.3,-5.25 51.9,-4.2 51.6,-3.1 51.4,' +
    '-2.7 51.6,-3.1 51.2,-4.3 51.15,-4.6 50.8,-5.05 50.4',
  ireland:
    '-6.36 52.17,-8.3 51.75,-9.8 51.45,-10.4 52.1,-9.6 52.6,-9.2 53.15,-10.1 53.45,-10 54.25,-8.6 54.3,-8.6 54.75,-8.3 55.15,-7.3 55.35,-6.1 55.2,-5.5 54.5,-6.2 54,-6.1 53.3',
  africa:
    '-11 30,-9.7 30.6,-9.3 32.4,-6.85 34.05,-5.95 35.78,-5.35 35.88,-4.6 35.2,-2.95 35.35,-2.1 35.1,-0.7 35.75,0.2 36.05,1.5 36.5,3 36.82,5.1 36.8,7.7 36.95,9.8 37.33,11 37.05,10.5 36,11 34,11 30',
  mallorca: '2.35 39.6,3.1 39.95,3.45 39.7,3.05 39.28',
  corsica: '8.6 42.4,9.4 43,9.55 42.1,9.2 41.4,8.7 41.6',
  sardinia: '8.2 40.95,9.2 41.25,9.75 40.6,9.55 39.15,8.9 38.9,8.4 39.2,8.4 40.4',
  sicily: '12.5 38,13.4 38.15,15.6 38.25,15.1 36.7,12.6 37.55',
} as const;
const BORDER =
  '-8.87 41.87,-8.2 42.13,-8.1 41.83,-7.2 41.88,-6.55 41.93,-6.2 41.57,-6.85 41.03,-6.82 40.35,-7.02 40.15,-6.9 39.67,-7.5 39.62,-7.02 39.05,-7.25 38.7,-7.3 38.4,-6.98 38.18,-7.5 37.7,-7.4 37.17';

const path = (text: string): string =>
  text
    .split(',')
    .map((pair, i) => {
      const [lon, lat] = pair.split(' ').map(Number) as [number, number];
      const p = project([lon, lat]);
      return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join('');
export const LAND = Object.values(OUTLINES).map((o) => `${path(o)}Z`).join('');
export const PORTUGAL_BORDER = path(BORDER);
