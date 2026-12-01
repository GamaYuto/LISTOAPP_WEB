import { useContext } from 'react';
import { AuthContext } from './AuthContext';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return context;
};

/** Usuario de la sesión, para pantallas que solo se muestran con sesión iniciada. */
export const useCurrentUser = () => {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error('No hay una sesión iniciada.');
  return state.user;
};
