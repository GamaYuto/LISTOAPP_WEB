const MAX_ITEMS = 50;
const MAX_DESCRIPTION = 200;
const MAX_DIMENSIONS = 50;
const MAX_QUANTITY = 50;

type Result = { ok: true; value: string | null } | { ok: false; message: string };

const invalid: Result = {
  ok: false,
  message: 'Las medidas de la cotización no son válidas. Revisa cada pieza (cantidad entre 1 y 50).',
};

const isShortText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max;

/**
 * Valida el campo `dimensions` del formulario público de cotización y devuelve el JSON
 * normalizado que se guarda (solo description, dimensions y quantity).
 */
export const normalizeDimensions = (raw: unknown): Result => {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  if (typeof raw !== 'string') return invalid;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalid;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_ITEMS) return invalid;

  const items: { description: string; dimensions: string; quantity: number }[] = [];
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return invalid;
    const { description, dimensions, quantity } = item as Record<string, unknown>;
    if (
      !isShortText(description, MAX_DESCRIPTION) ||
      !isShortText(dimensions, MAX_DIMENSIONS) ||
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY
    ) {
      return invalid;
    }
    items.push({ description, dimensions, quantity });
  }

  return { ok: true, value: JSON.stringify(items) };
};
