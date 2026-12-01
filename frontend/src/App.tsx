import { useState } from 'react';
import Login from './pages/Login';
import Register from './pages/Register';
import CreateRequest from './components/CreateRequest';
import DashboardProvider from './context/DashboardProvider';
import HomePublic from './pages/HomePublic';
import WindowQuotesAdmin from './pages/WindowQuotesAdmin';
import { useAuth } from './features/auth/useAuth';
import { SessionLoading, SessionUnreachable } from './app/SessionScreens';
import type { Notice, PublicView } from './app/views';
import { MESSAGES } from './shared/api/client';

function App() {
  const { state, logout, retry } = useAuth();
  const [view, setView] = useState<PublicView>('home-public');
  const [notice, setNotice] = useState<Notice | null>(null);

  // Al cerrarse la sesión se decide qué pantalla pública mostrar (ajuste durante el renderizado).
  const reason = state.status === 'anonymous' ? state.reason : undefined;
  const [lastReason, setLastReason] = useState<typeof reason>(undefined);
  if (reason !== lastReason) {
    setLastReason(reason);
    if (reason === 'expired') {
      setView('login');
      setNotice({ type: 'warning', text: MESSAGES.sessionExpired });
    } else if (reason === 'logout') {
      setView('home-public');
      setNotice(null);
    }
  }

  const goTo = (next: PublicView) => {
    setNotice(null);
    setView(next);
  };

  if (state.status === 'loading') return <SessionLoading />;

  if (state.status === 'unreachable') {
    return <SessionUnreachable message={state.message} onRetry={retry} onLogout={logout} />;
  }

  if (state.status === 'anonymous') {
    if (view === 'home-public') return <HomePublic setView={goTo} />;

    return (
      <div className="min-h-screen flex justify-center items-center p-4 bg-surface font-sans text-on-surface">
        {view === 'login' ? (
          <Login setView={goTo} notice={notice} />
        ) : (
          <Register
            setView={goTo}
            onRegistered={() => {
              setNotice({ type: 'success', text: 'Cuenta creada correctamente. Ya puedes iniciar sesión.' });
              setView('login');
            }}
          />
        )}
      </div>
    );
  }

  const { role } = state.user;

  if (role === 'ADMIN') {
    return (
      <div className="min-h-screen bg-surface flex flex-col w-full text-on-surface">
        <header className="bg-surface/90 backdrop-blur-xl border-b border-surface-container p-4 flex justify-between items-center px-4 md:px-8 sticky top-0 z-40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
            </div>
            <span className="text-lg md:text-xl font-extrabold tracking-tight text-on-surface">
              Listo<span className="text-secondary">App</span> Admin
            </span>
          </div>
          <button
            onClick={logout}
            className="text-xs font-bold text-error hover:underline transition cursor-pointer"
          >
            Cerrar Sesión
          </button>
        </header>
        <div className="flex-1 flex justify-center p-4 md:p-8 items-start">
          <div className="w-full max-w-6xl">
            <WindowQuotesAdmin />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex justify-center items-start bg-surface font-sans text-on-surface">
      {role === 'PROVIDER' ? <DashboardProvider onLogout={logout} /> : <CreateRequest onLogout={logout} />}
    </div>
  );
}

export default App;
