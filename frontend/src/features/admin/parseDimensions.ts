export interface QuoteDimension {
  description?: string;
  dimensions?: string;
  quantity?: number;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

/**
 * `dimensions` llega de un formulario público: puede contener cualquier cosa.
 * Devuelve solo elementos seguros de pintar.
 */
export const parseDimensions = (raw: string | null): QuoteDimension[] => {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed.filter(isPlainObject).map((item) => ({
    description: text(item.description),
    dimensions: text(item.dimensions),
    quantity: typeof item.quantity === 'number' && Number.isFinite(item.quantity) ? item.quantity : undefined,
  }));
};
