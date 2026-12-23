import { Component, type ReactNode } from 'react';

/** Replaces a blank screen with a way back. The default link drops the address's state, which may be the cause. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <main className="failure" role="alert">
        <h1>A malha não abriu</h1>
        <p>Ocorreu um erro inesperado neste dispositivo. Os dados da família não foram afetados.</p>
        <a className="button" href={window.location.pathname}>
          Recomeçar
        </a>
        <p className="hint">Se voltar a acontecer, atualize o navegador ou abra a ligação no Safari ou no Chrome.</p>
      </main>
    );
  }
}
