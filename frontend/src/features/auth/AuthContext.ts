import { createContext } from 'react';
import type { UserProfile } from '../../shared/api/types';

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous'; reason?: 'logout' | 'expired' }
  | { status: 'unreachable'; message: string }
  | { status: 'authenticated'; user: UserProfile };

export interface AuthContextValue {
  state: AuthState;
  /** Lanza un `ApiError` si las credenciales no valen o el servidor falla. */
  login: (credentials: { email: string; password: string }) => Promise<void>;
  logout: () => void;
  /** Vuelve a intentar recuperar la sesión guardada. */
  retry: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
