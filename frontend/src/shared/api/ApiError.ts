/** `network`: sin respuesta · `timeout`: tardó demasiado · `http`: respuesta de error · `parse`: respuesta ilegible. */
export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse';

/** Error de cualquier llamada a la API. `message` ya viene en español, listo para mostrar. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** Código HTTP, o 0 si no hubo respuesta. */
  readonly status: number;

  constructor(message: string, kind: ApiErrorKind, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}
