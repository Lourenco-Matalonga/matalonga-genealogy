import type { Ref } from 'react';

/** The living mesh. All drawing and gestures belong to SceneEngine. */
export function GraphCanvas({ ref }: { ref: Ref<HTMLCanvasElement> }) {
  return (
    <canvas
      ref={ref}
      className="scene-canvas scene-canvas--live"
      role="img"
      aria-label="Family mesh of 131 people. Use search or the Atlas to browse the same people as text."
    />
  );
}
