import { ringRadius } from '../layout/astrolabe';
import type { Point } from '../layout/chronos';

export interface Curve {
  p0: Point;
  c1: Point;
  c2: Point;
  p1: Point;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix = (a: Point, b: Point, t: number): Point => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
});
export const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export function pointOn({ p0, c1, c2, p1 }: Curve, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/** The parts of a curve before and after `t`. */
export function splitCurve({ p0, c1, c2, p1 }: Curve, t: number): [Curve, Curve] {
  const a = mix(p0, c1, t);
  const b = mix(c1, c2, t);
  const c = mix(c2, p1, t);
  const d = mix(a, b, t);
  const e = mix(b, c, t);
  const m = mix(d, e, t);
  return [
    { p0, c1: a, c2: d, p1: m },
    { p0: m, c1: e, c2: c, p1 },
  ];
}

const atRadius = (p: Point, r: number, fallback: Point): Point => {
  const d = Math.hypot(p.x, p.y);
  return d < 1 ? mix(p, fallback, 0.4) : { x: (p.x / d) * r, y: (p.y / d) * r };
};

/** People from the fifth ring outwards sit on a spiral arm. */
const ARMS_FROM = ringRadius(5) - 1;

/** Radial S-curve on the Astrolabe blending into a horizontal one on Chronos. */
export function descentCurve(p0: Point, p1: Point, chronosAmount: number): Curve {
  const r0 = Math.hypot(p0.x, p0.y);
  const r1 = Math.hypot(p1.x, p1.y);
  const mx = (p0.x + p1.x) / 2;
  if (Math.min(r0, r1) > ARMS_FROM) {
    // Along a spiral arm, bearing and radius advance together, so the arm reads as one sweep.
    const a0 = Math.atan2(p0.y, p0.x);
    const turn = Math.atan2(
      Math.sin(Math.atan2(p1.y, p1.x) - a0),
      Math.cos(Math.atan2(p1.y, p1.x) - a0),
    );
    const along = (t: number, lift: number): Point => {
      const r = lerp(r0, r1, t) * lift;
      return { x: r * Math.cos(a0 + turn * t), y: r * Math.sin(a0 + turn * t) };
    };
    // Two people on the same ring: bow outwards, clear of anyone between them. Neighbours have nobody between.
    const sameRing = Math.abs(r0 - r1) < 20 ? 0.035 * Math.min(1, Math.abs(turn) / 0.16) : 0;
    const lift = 1 + (turn * turn) / 9 + sameRing;
    return {
      p0,
      c1: mix(along(1 / 3, lift), { x: mx, y: p0.y }, chronosAmount),
      c2: mix(along(2 / 3, lift), { x: mx, y: p1.y }, chronosAmount),
      p1,
    };
  }
  const rm = (r0 + r1) / 2;
  return {
    p0,
    c1: mix(atRadius(p0, rm, p1), { x: mx, y: p0.y }, chronosAmount),
    c2: mix(atRadius(p1, rm, p0), { x: mx, y: p1.y }, chronosAmount),
    p1,
  };
}

/** Bow away from the centre on the Astrolabe, upward on Chronos. */
export function siblingCurve(p0: Point, p1: Point, chronosAmount: number): Curve {
  const mid = mix(p0, p1, 0.5);
  const span = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const r = Math.hypot(mid.x, mid.y) || 1;
  const out = mix({ x: mid.x / r, y: mid.y / r }, { x: 0, y: -1 }, chronosAmount);
  const bow = Math.min(span * 0.42, 120);
  const lift = (p: Point) => ({
    x: lerp(p.x, mid.x, 0.35) + out.x * bow,
    y: lerp(p.y, mid.y, 0.35) + out.y * bow,
  });
  return { p0, c1: lift(p0), c2: lift(p1), p1 };
}

export const straight = (p0: Point, p1: Point): Curve => ({
  p0,
  c1: mix(p0, p1, 1 / 3),
  c2: mix(p0, p1, 2 / 3),
  p1,
});

export const transformCurve = (c: Curve, f: (p: Point) => Point): Curve => ({
  p0: f(c.p0),
  c1: f(c.c1),
  c2: f(c.c2),
  p1: f(c.p1),
});

/** Small deterministic generator (mulberry32) for decorative placement. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Starts a rounded-rectangle path. Canvas `roundRect` is missing from older phone browsers. */
export function traceRoundedRect(
  ctx: Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'arcTo' | 'closePath'>,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
