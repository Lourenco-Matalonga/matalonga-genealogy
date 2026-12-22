import { Layers, Pause, Route, ShieldCheck, Sparkles } from 'lucide-react';
import { actions, useStore } from '../state/store';
import { Sheet } from './ui';

/** Tools that have no slot of their own in the phone dock. */
export function MoreSheet() {
  const open = useStore((s) => s.moreOpen);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const motion = useStore((s) => s.motion);
  if (!open) return null;
  return (
    <Sheet title="Mais" onClose={() => actions.setMore(false)}>
      <ul className="more">
        <li>
          <button type="button" onClick={() => actions.openPath()}>
            <Route size={20} aria-hidden="true" />
            <span>Traçador de parentesco<small>O caminho entre duas pessoas</small></span>
          </button>
        </li>
        <li>
          <button type="button" className="more__gold" onClick={actions.ignite}>
            <Sparkles size={20} aria-hidden="true" />
            <span>Acender a linhagem real<small>De Carlos Magno a Benedita, em 18 segundos</small></span>
          </button>
        </li>
        <li>
          <button type="button" role="switch" aria-checked={verifiedOnly} onClick={actions.toggleVerified}>
            <ShieldCheck size={20} aria-hidden="true" />
            <span>Apenas verificados<small>Oculta as duas entradas de contexto histórico</small></span>
            <i className="switch" aria-hidden="true" />
          </button>
        </li>
        <li>
          <button type="button" role="switch" aria-checked={motion} onClick={actions.toggleMotion}>
            <Pause size={20} aria-hidden="true" />
            <span>Movimento<small>Pulsos, voos e nós que respiram</small></span>
            <i className="switch" aria-hidden="true" />
          </button>
        </li>
        <li>
          <button type="button" onClick={() => actions.setLegend(true)}>
            <Layers size={20} aria-hidden="true" />
            <span>Casas e símbolos<small>O que significam as formas e as ligações</small></span>
          </button>
        </li>
      </ul>
    </Sheet>
  );
}
