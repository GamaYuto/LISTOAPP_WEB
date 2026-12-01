import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import ErrorBoundary from '../app/ErrorBoundary';
import AuthProvider from '../features/auth/AuthProvider';
import { setAuthToken } from '../shared/api/token';
import type { Role } from '../shared/api/types';
import { makeToken, makeUser } from './fixtures';
import { json } from './fetchMock';

/** Monta la app completa, igual que main.tsx. */
export const renderApp = () => {
  const user = userEvent.setup();
  render(
    <StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
  return user;
};

/** Deja guardado un token del rol indicado (sesión iniciada). */
export const signInAs = (role: Role) => setAuthToken(makeToken(role));

/** Rutas que cada panel pide al abrirse. */
export const panelRoutes = (role: Role) => ({
  'GET /auth/me': () => json(makeUser(role)),
  'GET /services/pending': () => json([]),
  'GET /services/my-jobs': () => json([]),
  'GET /offers/my-offers': () => json([]),
  'GET /services/my-requests': () => json([]),
  'GET /window-quotes': () => json([]),
});
