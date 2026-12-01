import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { getMyProfile, loginUser } from '../../services/api.service';
import { ApiError } from '../../shared/api/ApiError';
import { setUnauthorizedHandler } from '../../shared/api/client';
import {
  TOKEN_KEY,
  clearStoredSession,
  getAuthToken,
  hasSessionExpired,
  removeLegacySessionKeys,
  setAuthToken,
} from '../../shared/api/token';
import type { UserProfile } from '../../shared/api/types';
import { AuthContext } from './AuthContext';
import type { AuthContextValue, AuthState } from './AuthContext';
import { tokenRole } from './tokenRole';

const isOutdated = (token: string, user: UserProfile) => {
  const role = tokenRole(token);
  return role !== null && role !== user.role;
};

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    getAuthToken() ? { status: 'loading' } : { status: 'anonymous' },
  );

  const expire = useCallback(() => {
    clearStoredSession('expired');
    setState({ status: 'anonymous', reason: 'expired' });
  }, []);

  /** Recupera el usuario del token guardado. */
  const loadSession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    try {
      const user = await getMyProfile();
      if (getAuthToken() !== token) return; // La sesión cambió mientras respondía.
      if (isOutdated(token, user)) expire();
      else setState({ status: 'authenticated', user });
    } catch (error) {
      if (getAuthToken() !== token) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
        expire();
      } else {
        // El servidor no responde: se conserva el token para reintentar.
        setState({
          status: 'unreachable',
          message: error instanceof Error ? error.message : 'No se pudo recuperar la sesión.',
        });
      }
    }
  }, [expire]);

  useEffect(() => {
    removeLegacySessionKeys();

    // Un 401 solo cierra la sesión si el token rechazado sigue siendo el actual.
    setUnauthorizedHandler((tokenUsed) => {
      if (getAuthToken() === tokenUsed) expire();
    });

    // Sincroniza el cierre o cambio de cuenta hecho en otra pestaña.
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY && event.key !== null) return;
      if (getAuthToken()) {
        setState({ status: 'loading' });
        loadSession();
      } else {
        setState({ status: 'anonymous', reason: hasSessionExpired() ? 'expired' : 'logout' });
      }
    };
    window.addEventListener('storage', handleStorage);

    loadSession();

    return () => {
      setUnauthorizedHandler(null);
      window.removeEventListener('storage', handleStorage);
    };
  }, [expire, loadSession]);

  const login = useCallback<AuthContextValue['login']>(async (credentials) => {
    const { token } = await loginUser(credentials);
    setAuthToken(token);
    try {
      const user = await getMyProfile();
      setState({ status: 'authenticated', user });
    } catch (error) {
      clearStoredSession();
      throw error;
    }
  }, []);

  const logout = useCallback(() => {
    clearStoredSession();
    setState({ status: 'anonymous', reason: 'logout' });
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    loadSession();
  }, [loadSession]);

  const value = useMemo(() => ({ state, login, logout, retry }), [state, login, logout, retry]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
