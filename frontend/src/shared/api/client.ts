import { ApiError } from './ApiError';
import { getAuthToken } from './token';

const resolveApiBaseUrl = (): string => {
  // 1. URL explícita (producción: VITE_API_URL=https://tudominio.com/api en .env.production)
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;

  if (typeof window !== 'undefined') {
    // 2. Desarrollo con Vite (puerto 5173): el backend corre en el puerto 3000 del mismo host,
    //    lo que permite probar desde el móvil en la red local.
    if (window.location.port === '5173') {
      return `http://${window.location.hostname}:3000/api`;
    }

    // 3. Mismo dominio detrás de Nginx (el VPS reenvía /api al backend).
    return `${window.location.origin}/api`;
  }

  return 'http://localhost:3000/api';
};

export const API_URL = resolveApiBaseUrl();

const READ_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 60_000;

export const MESSAGES = {
  network: 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
  readTimeout: 'El servidor tarda demasiado en responder. Inténtalo de nuevo.',
  writeTimeout: 'El servidor tarda demasiado en responder. Comprueba si el cambio se aplicó antes de volver a intentarlo.',
  server: 'Ha ocurrido un error en el servidor. Inténtalo de nuevo en unos minutos.',
  tooLarge: 'El archivo es demasiado grande.',
  tooMany: 'Demasiadas solicitudes, intenta de nuevo en unos minutos.',
  sessionExpired: 'Tu sesión ha expirado. Inicia sesión de nuevo.',
  unexpected: 'El servidor devolvió una respuesta inesperada.',
  forbidden: 'No tienes permiso para realizar esta acción.',
  generic: 'No se pudo completar la operación.',
} as const;

/** Mensajes del backend que todavía están en inglés. */
const BACKEND_TRANSLATIONS: Record<string, string> = {
  'Invalid credentials': 'Correo o contraseña incorrectos.',
  'Email and password are required': 'El correo y la contraseña son obligatorios.',
  'Missing required fields': 'Faltan campos obligatorios.',
  'Service request not found': 'La solicitud ya no existe.',
  'Service request not found.': 'La solicitud ya no existe.',
  'User not found': 'El usuario no existe.',
  'Invalid status': 'El estado indicado no es válido.',
};

type UnauthorizedHandler = (tokenUsed: string) => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** La sesión se registra aquí para enterarse de que el backend ya no acepta su token. */
export const setUnauthorizedHandler = (handler: UnauthorizedHandler | null): void => {
  onUnauthorized = handler;
};

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  json?: unknown;
  formData?: FormData;
  /** Enviar el token de la sesión (por defecto sí). */
  auth?: boolean;
  responseType?: 'json' | 'blob';
  timeoutMs?: number;
}

const errorMessage = (status: number, backendMessage: string | undefined, sentToken: boolean): string => {
  if (status >= 500) return MESSAGES.server;
  if (status === 413) return MESSAGES.tooLarge;
  if (status === 401 && sentToken) return MESSAGES.sessionExpired;
  if (backendMessage?.startsWith('Forbidden')) return MESSAGES.forbidden;
  if (backendMessage) return BACKEND_TRANSLATIONS[backendMessage] ?? backendMessage;
  if (status === 429) return MESSAGES.tooMany;
  if (status === 403) return MESSAGES.forbidden;
  return MESSAGES.generic;
};

const readBackendMessage = async (response: Response): Promise<string | undefined> => {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
    return body.message;
  }
  return undefined;
};

/** Única puerta de salida hacia la API: devuelve los datos o lanza un `ApiError`. */
export const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const { method = 'GET', json, formData, auth = true, responseType = 'json' } = options;
  const token = auth ? getAuthToken() : null;

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? (formData ? UPLOAD_TIMEOUT_MS : READ_TIMEOUT_MS);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const timeoutError = () =>
    new ApiError(method === 'GET' ? MESSAGES.readTimeout : MESSAGES.writeTimeout, 'timeout');

  try {
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: formData ?? (json !== undefined ? JSON.stringify(json) : undefined),
        signal: controller.signal,
      });
    } catch {
      throw controller.signal.aborted ? timeoutError() : new ApiError(MESSAGES.network, 'network');
    }

    if (!response.ok) {
      const backendMessage = await readBackendMessage(response);
      if (response.status === 401 && token) onUnauthorized?.(token);
      throw new ApiError(errorMessage(response.status, backendMessage, Boolean(token)), 'http', response.status);
    }

    try {
      return (responseType === 'blob' ? await response.blob() : await response.json()) as T;
    } catch {
      throw controller.signal.aborted ? timeoutError() : new ApiError(MESSAGES.unexpected, 'parse', response.status);
    }
  } finally {
    clearTimeout(timer);
  }
};
