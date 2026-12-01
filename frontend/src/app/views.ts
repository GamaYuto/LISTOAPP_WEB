/** Pantallas sin sesión (se sustituirán por rutas en la fase de navegación). */
export type PublicView = 'home-public' | 'login' | 'register';

/** Aviso que la pantalla de inicio de sesión muestra al llegar. */
export interface Notice {
  type: 'success' | 'warning';
  text: string;
}
