import { LocateFixed, Maximize2, Minus, Plus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { astrolabe } from '../layout/astrolabe';
import { chronos } from '../layout/chronos';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';

const W = 188;
const H = 132;

function bounds(positions: ReadonlyMap<string, { x: number; y: number }>) {
  const xs = [...positions.values()].map((p) => p.x);
  const ys = [...positions.values()].map((p) => p.y);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0;
  const h = Math.max(...ys) - y0;
  const k = Math.min((W - 20) / w, (H - 20) / h);
  return { k, x: (W - w * k) / 2 - x0 * k, y: (H - h * k) / 2 - y0 * k };
}
const FRAMES = { astrolabe: bounds(astrolabe), chronos: bounds(chronos.positions) };

function Minimap() {
  const engine = useEngine();
  const view = useStore((s) => s.view);
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = FRAMES[view === 'chronos' ? 'chronos' : 'astrolabe'];
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!engine || !canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    let skip = 0;
    const draw = () => {
      // In calm mode a change draws a single frame, which must not be skipped.
      if (useStore.getState().motion && skip++ % 3) return;
      const { nodes, viewport: v } = engine.minimapData();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) {
        ctx.globalAlpha = Math.max(0.12, n.alpha) * (n.alpha === 0 ? 0 : 0.95);
        ctx.fillStyle = n.color;
        ctx.fillRect(n.at.x * frame.k + frame.x - 1, n.at.y * frame.k + frame.y - 1, 2.2, 2.2);
      }
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#ECE8DF';
      ctx.strokeRect(v.x * frame.k + frame.x, v.y * frame.k + frame.y, v.w * frame.k, v.h * frame.k);
    };
    draw();
    engine.afterFrame.add(draw);
    return () => void engine.afterFrame.delete(draw);
  }, [engine, frame]);
  const go = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    engine?.centerAt({ x: (e.clientX - r.left - frame.x) / frame.k, y: (e.clientY - r.top - frame.y) / frame.k });
  };
  return (
    <canvas ref={ref} className="minimap" style={{ width: W, height: H }} onPointerDown={go} onPointerMove={go} aria-hidden="true" />
  );
}

function Telemetry() {
  const engine = useEngine();
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!engine) return;
    const show: Parameters<typeof engine.telemetry.add>[0] = (t) => {
      if (ref.current)
        ref.current.textContent = `AR ${t.ra} / DEC ${t.dec} / PROF-GEN ${t.depth}`;
    };
    engine.telemetry.add(show);
    return () => void engine.telemetry.delete(show);
  }, [engine]);
  return (
    <p className="telemetry" ref={ref} aria-hidden="true">
      AR 00h00m / DEC +90,0° / PROF-GEN G00
    </p>
  );
}

export function Hud() {
  const engine = useEngine();
  const view = useStore((s) => s.view);
  const igniting = useStore((s) => s.igniting);
  if (view === 'atlas') return null;
  return (
    <div className="hud" data-view={view} data-igniting={igniting || undefined}>
      <div className="hud__map panel">
        <Minimap />
        <div className="hud__zoom">
          <button type="button" className="icon-button" aria-label="Aproximar" title="Aproximar (+)" onClick={() => engine?.zoomBy(1.5)}><Plus size={16} aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Afastar" title="Afastar (−)" onClick={() => engine?.zoomBy(1 / 1.5)}><Minus size={16} aria-hidden="true" /></button>
          <button
            type="button"
            className="icon-button"
            aria-label="Ver toda a linhagem"
            title="Ver toda a linhagem (F)"
            onClick={() => {
              // A house or a selection would leave the rest too faint to see.
              actions.clearFilter();
              engine?.fitAll();
            }}
          >
            <Maximize2 size={16} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" aria-label="Voltar ao núcleo familiar" title="Voltar ao núcleo familiar (0)" onClick={() => engine?.recenter()}><LocateFixed size={16} aria-hidden="true" /></button>
        </div>
      </div>
      {view === 'astrolabe' && <Telemetry />}
    </div>
  );
}
