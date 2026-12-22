import { ERAS, MILESTONES } from '../domain/eras';
import { polar, ringRadius } from '../layout/astrolabe';
import { chronos } from '../layout/chronos';
import { eraStartX, TIMELINE_WIDTH, yearToX } from '../layout/eraScale';
import { clamp, seeded } from './geometry';
import { houseColor, IVORY, MONO, rgba, SANS, SERIF, VOID } from './palette';
import { makeCanvas } from './sprites';

export interface Camera {
  x: number;
  y: number;
  k: number;
}
export interface SkyFrame {
  width: number;
  height: number;
  dpr: number;
  camera: Camera;
  time: number;
  /** 0 = Astrolabe, 1 = Chronos. */
  chronosAmount: number;
  scrubYear: number;
  dim: number;
  top: number;
  left: number;
}

const TILE = 960;
const MILESTONE_Y = -96;

/** Seamless jittered triangulation: every edge that leaves the tile re-enters opposite. */
function drawMeshTile(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(TILE, TILE);
  const random = seeded(1109);
  const cols = 8;
  const rows = 8;
  const sx = TILE / cols;
  const sy = TILE / rows;
  const jitter = Array.from({ length: cols * rows }, () => [
    (random() - 0.5) * sx * 0.62,
    (random() - 0.5) * sy * 0.62,
    random(),
  ]);
  const point = (c: number, r: number): [number, number, number] => {
    const j = jitter[((r + rows) % rows) * cols + ((c + cols) % cols)]!;
    const shift = ((r % 2) + 2) % 2 ? sx / 2 : 0;
    return [c * sx + shift + j[0]!, r * sy + j[1]!, j[2]!];
  };
  for (let r = -1; r <= rows; r++)
    for (let c = -1; c <= cols; c++) {
      const [x, y, w] = point(c, r);
      const odd = ((r % 2) + 2) % 2;
      for (const [dc, dr] of [
        [1, 0],
        [odd, 1],
        [odd - 1, 1],
      ] as const) {
        const [x2, y2, w2] = point(c + dc, r + dr);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba('#8FC7D9', 0.13 + 0.3 * w * w2);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, w > 0.8 ? 2.6 : 1.4, 0, Math.PI * 2);
      ctx.fillStyle = rgba(w > 0.8 ? '#7FD9E6' : IVORY, w > 0.8 ? 0.75 : 0.34);
      ctx.fill();
      if (w > 0.86) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.strokeStyle = rgba('#7FD9E6', 0.4);
        ctx.stroke();
      }
    }
  return canvas;
}

function drawNebula(color: string): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.45, rgba(color, 0.55));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

export class SkyRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mesh = drawMeshTile();
  private readonly cobalt = drawNebula('#111936');
  private readonly teal = drawNebula('#06242C');

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is unavailable');
    this.ctx = ctx;
  }

  draw(f: SkyFrame): void {
    const { ctx } = this;
    const w = Math.round(f.width * f.dpr);
    const h = Math.round(f.height * f.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, f.width, f.height);
    this.nebulae(f);
    this.tile(f, 0.05, 0.8, 0.3 * f.dim);
    this.tile(f, 0.16, 1.6, 0.42 * f.dim);
    if (f.chronosAmount < 1) this.rings(f, (1 - f.chronosAmount) * f.dim);
    if (f.chronosAmount > 0) this.timeline(f, f.chronosAmount * f.dim);
    ctx.globalAlpha = 1;
  }

  private nebulae(f: SkyFrame): void {
    const { ctx } = this;
    const s = Math.max(f.width, f.height);
    const px = f.camera.x * 0.03;
    const py = f.camera.y * 0.03;
    const drift = Math.sin(f.time * 0.05) * 20;
    ctx.globalAlpha = 0.35;
    ctx.drawImage(this.cobalt, f.width * 0.62 - s * 0.6 + px, -s * 0.55 + py + drift, s * 1.4, s * 1.3);
    ctx.drawImage(this.teal, -s * 0.5 + px - drift, f.height * 0.5 - s * 0.35 + py, s * 1.35, s * 1.25);
  }

  private tile(f: SkyFrame, parallax: number, scale: number, alpha: number): void {
    const { ctx } = this;
    const size = TILE * scale;
    const ox = (((f.camera.x * parallax) % size) - size) % size;
    const oy = (((f.camera.y * parallax) % size) - size) % size;
    ctx.globalAlpha = alpha;
    for (let x = ox; x < f.width; x += size)
      for (let y = oy; y < f.height; y += size) ctx.drawImage(this.mesh, x, y, size, size);
  }

  private rings(f: SkyFrame, alpha: number): void {
    const { ctx } = this;
    const { x, y, k } = f.camera;
    ctx.lineWidth = 1;
    const far = Math.max(
      Math.hypot(x, y),
      Math.hypot(f.width - x, y),
      Math.hypot(x, f.height - y),
      Math.hypot(f.width - x, f.height - y),
    );
    const inside = x > 0 && x < f.width && y > 0 && y < f.height;
    const near = inside
      ? 0
      : Math.hypot(clamp(0, -x, f.width - x), clamp(0, -y, f.height - y));
    ctx.font = `9.5px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stride = 95 * k < 16 ? 5 : 1;
    for (let d = 1; d <= 37; d++) {
      const major = d % 5 === 0;
      if (stride > 1 && !major && d !== 37) continue;
      const r = ringRadius(d) * k;
      if (r < near - 30 || r > far + 30) continue;
      ctx.globalAlpha = alpha * (major ? 0.17 : 0.075);
      ctx.strokeStyle = IVORY;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (major || d === 1) this.ticks(f, r, d === 1 ? 15 : 5, alpha, d === 5 || d === 20);
      if (r > 50 && d > 1) {
        // These bearings run between the branches and clear of every arm.
        const at = polar(r, d > 18 ? 20 : 267);
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = IVORY;
        ctx.fillText(`G${d}`, x + at.x, y + at.y);
      }
    }
    // A slow reticle just outside the family core.
    const r = ringRadius(1.57) * k;
    if (r > 60) {
      const turn = f.time * 0.02;
      ctx.globalAlpha = alpha * 0.22;
      ctx.setLineDash([2, 7]);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x, y, r, turn + (i * Math.PI * 2) / 3, turn + (i * Math.PI * 2) / 3 + 1.2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  private ticks(f: SkyFrame, r: number, step: number, alpha: number, labelled: boolean): void {
    const { ctx } = this;
    const { x, y } = f.camera;
    ctx.beginPath();
    for (let b = 0; b < 360; b += step) {
      const a = (b * Math.PI) / 180;
      const len = b % 30 === 0 ? 9 : 4;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const px = x + cos * r;
      const py = y + sin * r;
      if (px < -10 || py < -10 || px > f.width + 10 || py > f.height + 10) continue;
      ctx.moveTo(px, py);
      ctx.lineTo(px + cos * len, py + sin * len);
    }
    ctx.globalAlpha = alpha * 0.28;
    ctx.stroke();
    if (r < 200 || !labelled) return;
    ctx.fillStyle = IVORY;
    for (let b = 0; b < 360; b += 30) {
      const at = polar(r + 22, b);
      ctx.globalAlpha = alpha * 0.26;
      ctx.fillText(`${String(b).padStart(3, '0')}°`, x + at.x, y + at.y);
    }
  }

  private timeline(f: SkyFrame, alpha: number): void {
    const { ctx } = this;
    const { x, y, k } = f.camera;
    const sx = (wx: number) => wx * k + x;
    const sy = (wy: number) => wy * k + y;
    const bottom = sy(chronos.height + 20);
    const ceiling = f.top + 46;

    ERAS.forEach((era, i) => {
      const x0 = sx(eraStartX(i));
      const x1 = sx(eraStartX(i + 1));
      if (x1 < 0 || x0 > f.width) return;
      if (i % 2 === 0) {
        ctx.globalAlpha = alpha * 0.022;
        ctx.fillStyle = IVORY;
        ctx.fillRect(x0, 0, x1 - x0, f.height);
      }
      ctx.globalAlpha = alpha * 0.16;
      ctx.strokeStyle = IVORY;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x0) + 0.5, f.top);
      ctx.lineTo(Math.round(x0) + 0.5, f.height);
      ctx.stroke();
      const left = Math.max(x0, f.left) + 10;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = IVORY;
      ctx.font = `500 15px ${SERIF}`;
      if (left + ctx.measureText(era.name).width < x1 - 6) {
        ctx.globalAlpha = alpha * 0.82;
        ctx.fillText(era.name, left, f.top + 20);
        ctx.font = `10px ${MONO}`;
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillText(`${era.from}–${era.to}`, left, f.top + 37);
      }
    });

    for (const lane of chronos.lanes) {
      const y0 = sy(lane.top);
      const y1 = sy(lane.top + lane.height);
      if (y1 < ceiling || y0 > f.height) continue;
      ctx.globalAlpha = alpha * 0.045;
      ctx.fillStyle = houseColor(lane.house);
      ctx.fillRect(Math.max(0, sx(-60)), y0, sx(TIMELINE_WIDTH + 80) - Math.max(0, sx(-60)), y1 - y0 - 3);
    }

    // World milestones share one lane; labels drop out when they would collide.
    const my = Math.max(sy(MILESTONE_Y), ceiling + 14);
    ctx.font = `12px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let clear = -Infinity;
    MILESTONES.forEach((m, i) => {
      const mx = sx(yearToX(m.year));
      if (mx < f.left - 200 || mx > f.width) return;
      ctx.strokeStyle = IVORY;
      ctx.globalAlpha = alpha * 0.1;
      ctx.beginPath();
      ctx.moveTo(mx, my + 7);
      ctx.lineTo(mx, Math.min(bottom, f.height));
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.75;
      ctx.fillStyle = IVORY;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
      const text = `${m.year} ${m.title}`;
      const next = MILESTONES[i + 1];
      const end = mx + 9 + ctx.measureText(text).width + 12;
      if (mx > clear && mx > f.left && (!next || sx(yearToX(next.year)) > end)) {
        ctx.globalAlpha = alpha * 0.62;
        ctx.fillText(text, mx + 9, my);
        clear = end;
      }
    });

    const lx = sx(yearToX(f.scrubYear));
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = '#FFDF8C';
    ctx.fillRect(lx - 0.5, f.top + 44, 1, f.height);
  }
}
