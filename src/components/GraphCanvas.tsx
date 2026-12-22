import type { Ref } from 'react';
import { people } from '../domain/graph';

/** The living mesh. All drawing and gestures belong to SceneEngine. */
export function GraphCanvas({ ref }: { ref: Ref<HTMLCanvasElement> }) {
  return (
    <canvas
      ref={ref}
      className="scene-canvas scene-canvas--live"
      role="img"
      aria-label={`Malha familiar de ${people.length} pessoas. Use a pesquisa ou o Atlas para percorrer as mesmas pessoas em texto.`}
    />
  );
}
