import type { Ref } from 'react';

/** Obsidian backdrop: nebula washes, geodesic mesh, astrolabe rings or the era grid. */
export function SkyCanvas({ ref }: { ref: Ref<HTMLCanvasElement> }) {
  return <canvas ref={ref} className="scene-canvas" aria-hidden="true" />;
}
