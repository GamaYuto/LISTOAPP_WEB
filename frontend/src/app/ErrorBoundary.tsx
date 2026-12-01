import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { clearStoredSession } from '../shared/api/token';

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/** Evita la pantalla en blanco cuando una vista lanza un error al pintarse. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error de interfaz:', error, info.componentStack);
  }

  handleLogout = () => {
    clearStoredSession();
    window.location.reload();
  };

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div role="alert" className="max-w-sm w-full text-center space-y-4 bg-white border border-surface-container-high rounded-3xl p-8 shadow-sm">
          <h1 className="text-lg font-black text-on-surface">Algo ha fallado</h1>
          <p className="text-sm text-on-surface-variant">
            La pantalla no se ha podido mostrar. Recarga la página; si sigue igual, cierra la sesión.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="w-full py-3 rounded-2xl bg-brand-accent hover:bg-brand-accent-hover text-brand-dark text-sm font-bold cursor-pointer"
          >
            Recargar
          </button>
          <button onClick={this.handleLogout} className="text-xs font-bold text-on-surface-variant hover:underline cursor-pointer">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }
}
