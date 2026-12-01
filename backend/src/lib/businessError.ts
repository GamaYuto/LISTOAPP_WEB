/**
 * Error de regla de negocio. Se lanza dentro de una transacción para deshacerla
 * y el controlador lo traduce a una respuesta HTTP con `status` y `message`.
 */
export class BusinessError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'BusinessError';
  }
}
