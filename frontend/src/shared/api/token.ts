/** Lo único que la app guarda de la sesión es el token; el usuario se pide a /auth/me. */
export const TOKEN_KEY = 'token';

/** Marca que la última sesión terminó por vencimiento, para que las demás pestañas lo sepan. */
const EXPIRED_KEY = 'sessionExpired';

/** Claves que guardaban versiones anteriores (incluían datos personales). */
const LEGACY_KEYS = ['role', 'email', 'userName', 'userPhone', 'userRating', 'user'];

export const getAuthToken = (): string | null => localStorage.getItem(TOKEN_KEY);

export const setAuthToken = (token: string): void => {
  localStorage.removeItem(EXPIRED_KEY);
  localStorage.setItem(TOKEN_KEY, token);
};

export const hasSessionExpired = (): boolean => localStorage.getItem(EXPIRED_KEY) !== null;

export const removeLegacySessionKeys = (): void => LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));

export const clearStoredSession = (reason?: 'expired'): void => {
  // La marca se escribe antes de borrar el token: las otras pestañas reaccionan a ese borrado.
  if (reason === 'expired') localStorage.setItem(EXPIRED_KEY, '1');
  else localStorage.removeItem(EXPIRED_KEY);
  localStorage.removeItem(TOKEN_KEY);
  removeLegacySessionKeys();
};
