import { HOUSES, type Shape } from '../domain/houses';
import type { HouseId, Tier } from '../domain/schema';
import { rgba, VOID } from './palette';

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  return [c, ctx];
}

/** Trace a specimen shape centred on the origin. Areas are optically matched. */
export function traceShape(ctx: CanvasRenderingContext2D | Path2D, shape: Shape, r: number): void {
  const poly = (n: number, radius: (i: number) => number, turn: number) => {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      const m = radius(i);
      if (i === 0) ctx.moveTo(Math.cos(a) * m, Math.sin(a) * m);
      else ctx.lineTo(Math.cos(a) * m, Math.sin(a) * m);
    }
    ctx.closePath();
  };
  switch (shape) {
    case 'hexagon':
      return poly(6, () => r * 1.08, -Math.PI / 2);
    case 'sun':
      return poly(16, (i) => (i % 2 ? r * 0.8 : r * 1.16), -Math.PI / 2);
    case 'circle':
      ctx.moveTo(r, 0);
      return ctx.arc(0, 0, r, 0, Math.PI * 2);
    case 'diamond':
      return poly(4, () => r * 1.24, -Math.PI / 2);
    case 'shield': {
      const w = r * 0.94;
      ctx.moveTo(-w, -r * 0.9);
      ctx.quadraticCurveTo(0, -r * 1.12, w, -r * 0.9);
      ctx.lineTo(w, r * 0.08);
      ctx.bezierCurveTo(w, r * 0.72, r * 0.42, r * 1.02, 0, r * 1.18);
      ctx.bezierCurveTo(-r * 0.42, r * 1.02, -w, r * 0.72, -w, r * 0.08);
      ctx.closePath();
    }
  }
}

const SPRITE = 224;
/** Shape radius inside a sprite; draw at `scale = wanted / BODY`. */
export const BODY = 62;

function drawBody(house: HouseId, tier: Tier): HTMLCanvasElement {
  const { color, shape } = HOUSES[house];
  const [canvas, ctx] = makeCanvas(SPRITE, SPRITE);
  ctx.translate(SPRITE / 2, SPRITE / 2);
  ctx.lineJoin = 'round';

  const outline = (r: number) => {
    ctx.beginPath();
    traceShape(ctx, shape, r);
  };
  outline(BODY);
  ctx.fillStyle = VOID;
  ctx.fill();
  const fill = ctx.createRadialGradient(0, -BODY * 0.35, 2, 0, 0, BODY * 1.2);
  fill.addColorStop(0, rgba(color, 0.42));
  fill.addColorStop(0.55, rgba(color, 0.16));
  fill.addColorStop(1, rgba(color, 0.05));
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.strokeStyle = color;
  if (tier === 'primary_verified') {
    ctx.lineWidth = 6.5;
    ctx.stroke();
  } else if (tier === 'geneall_verified') {
    ctx.lineWidth = 3;
    ctx.stroke();
    outline(BODY * 0.83);
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.75;
    ctx.stroke();
  } else if (tier === 'archival_verified') {
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    const e = BODY * 1.34;
    const arm = BODY * 0.36;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * (e - arm), sy * e);
        ctx.lineTo(sx * e, sy * e);
        ctx.lineTo(sx * e, sy * (e - arm));
        ctx.stroke();
      }
  } else {
    ctx.lineWidth = 4;
    ctx.setLineDash([11, 10]);
    ctx.globalAlpha = 0.85;
    ctx.stroke();
  }
  return canvas;
}

const memoize = <T>(make: (key: string) => T): ((key: string) => T) => {
  const cache = new Map<string, T>();
  return (key) => {
    let v = cache.get(key);
    if (v === undefined) {
      v = make(key);
      cache.set(key, v);
    }
    return v;
  };
};

const bodies = memoize((key) => {
  const [house, tier] = key.split('|') as [HouseId, Tier];
  return drawBody(house, tier);
});
export const bodySprite = (house: HouseId, tier: Tier): HTMLCanvasElement =>
  bodies(`${house}|${tier}`);
export const BODY_SPRITE_SIZE = SPRITE;

/** Pre-rendered glow, so nothing ever uses shadowBlur. */
const glowSprite = memoize((color) => {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, rgba(color, 0.95));
  g.addColorStop(0.12, rgba(color, 0.6));
  g.addColorStop(0.35, rgba(color, 0.2));
  g.addColorStop(0.7, rgba(color, 0.05));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
});

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  radius: number,
): void {
  ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);
}
