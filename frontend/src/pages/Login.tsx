import { useState } from 'react';
import { useAuth } from '../features/auth/useAuth';
import type { Notice, PublicView } from '../app/views';
import ListoLogo from '../components/ui/ListoLogo';

interface LoginProps {
  setView: (v: PublicView) => void;
  /** Aviso previo: cuenta recién creada o sesión expirada. */
  notice?: Notice | null;
}

export default function Login({ setView, notice }: LoginProps) {
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(formData); // Si va bien, la app cambia de pantalla sola.
    } catch (err) {
      const errorObj = err as Error;
      setError(errorObj.message || 'Error al iniciar sesión');
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 flex flex-col p-8 space-y-6 relative">
      <button 
        onClick={() => setView('home-public')} 
        className="absolute top-6 left-6 text-slate-400 hover:text-slate-600 transition flex items-center gap-1 text-sm font-semibold"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" /></svg>
        Inicio
      </button>
      {/* Logotipo Oficial según Sección 3 del Manual */}
      <div className="flex flex-col items-center text-center pt-4">
        <ListoLogo size="lg" variant="color" />
        <p className="text-slate-500 text-xs font-normal mt-2">Soluciones y servicios para tu hogar</p>
      </div>

      <div className="border-b border-slate-100 pb-2 text-center">
        <h2 className="text-xl font-heading font-bold text-brand-dark">Iniciar Sesión</h2>
        <p className="text-slate-400 text-xs mt-0.5">Ingresa tus credenciales para acceder</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {notice && !error && (
          <div
            role="status"
            className={`p-3.5 border rounded-2xl text-sm font-medium ${
              notice.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {notice.text}
          </div>
        )}

        {error && (
          <div role="alert" className="p-3.5 bg-red-50 border border-red-100 text-red-700 rounded-2xl text-sm font-medium">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="login-email" className="text-xs font-heading font-semibold text-slate-700 uppercase tracking-wider">Correo electrónico</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
              </svg>
            </span>
            <input
              id="login-email"
              name="email"
              autoComplete="email"
              type="email"
              required
              placeholder="ejemplo@correo.com"
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:border-brand-primary outline-none transition-all text-sm text-slate-800"
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="login-password" className="text-xs font-heading font-semibold text-slate-700 uppercase tracking-wider">Contraseña</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
              </svg>
            </span>
            <input
              id="login-password"
              name="password"
              autoComplete="current-password"
              type="password"
              required
              placeholder="••••••••"
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:border-brand-primary outline-none transition-all text-sm text-slate-800"
              onChange={e => setFormData({ ...formData, password: e.target.value })}
            />
          </div>
        </div>

        {/* Botón de envío en color amarillo/naranja con estado activo */}
        <button
          disabled={loading}
          type="submit"
          className="w-full py-3.5 bg-brand-accent hover:bg-brand-accent-hover text-brand-dark font-heading font-bold rounded-2xl shadow-lg shadow-yellow-500/10 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed text-center text-sm cursor-pointer mt-2"
        >
          {loading ? (
            <span className="flex items-center justify-center space-x-2">
              <svg className="animate-spin h-5 w-5 text-brand-dark" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Accediendo...</span>
            </span>
          ) : 'Iniciar Sesión'}
        </button>

        <p className="text-center text-xs text-slate-500 mt-4">
          ¿No tienes una cuenta?{' '}
          <button
            type="button"
            onClick={() => setView('register')}
            className="text-brand-primary font-bold hover:underline cursor-pointer"
          >
            Regístrate aquí
          </button>
        </p>
      </form>
    </div>
  );
}
