export function SessionLoading() {
  return (
    <div role="status" className="min-h-screen flex flex-col items-center justify-center gap-3 text-on-surface-variant">
      <div className="w-10 h-10 rounded-full border-4 border-surface-container-high border-t-primary animate-spin"></div>
      <span className="text-xs font-semibold">Cargando tu sesión...</span>
    </div>
  );
}

interface UnreachableProps {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
}

export function SessionUnreachable({ message, onRetry, onLogout }: UnreachableProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div role="alert" className="max-w-sm w-full text-center space-y-4 bg-white border border-surface-container-high rounded-3xl p-8 shadow-sm">
        <h1 className="text-lg font-black text-on-surface">No podemos conectar</h1>
        <p className="text-sm text-on-surface-variant">{message}</p>
        <button
          onClick={onRetry}
          className="w-full py-3 rounded-2xl bg-brand-accent hover:bg-brand-accent-hover text-brand-dark text-sm font-bold cursor-pointer"
        >
          Reintentar
        </button>
        <button onClick={onLogout} className="text-xs font-bold text-on-surface-variant hover:underline cursor-pointer">
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
