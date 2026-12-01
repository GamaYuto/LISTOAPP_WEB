/**
 * Rol que viaja dentro del JWT. Solo sirve para detectar que la sesión quedó desfasada
 * (el backend autoriza con este rol); no es una comprobación de seguridad.
 */
export const tokenRole = (token: string): string | null => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const data: unknown = JSON.parse(atob(payload));
    if (typeof data === 'object' && data !== null && 'role' in data && typeof data.role === 'string') {
      return data.role;
    }
    return null;
  } catch {
    return null;
  }
};
