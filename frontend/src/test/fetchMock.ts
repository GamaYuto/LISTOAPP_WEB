import { vi } from 'vitest';

export interface MockCall {
  key: string;
  headers: Record<string, string>;
  body: unknown;
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

type Route = (call: MockCall) => Response | Promise<Response>;

const readBody = (body: BodyInit | null | undefined): unknown =>
  typeof body === 'string' ? JSON.parse(body) : body;

/**
 * Sustituye `fetch` por una tabla de rutas como `'GET /auth/me'`.
 * Una llamada no prevista hace fallar la petición con un aviso claro.
 */
export const mockApi = (routes: Record<string, Route>) => {
  const calls: MockCall[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit = {}) => {
    const path = new URL(input).pathname.replace(/^\/api/, '');
    const call: MockCall = {
      key: `${init.method ?? 'GET'} ${path}`,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: readBody(init.body),
    };
    calls.push(call);
    const route = routes[call.key];
    if (!route) {
      console.error(`Llamada no prevista en la prueba: ${call.key}`);
      return json({ message: `Llamada no prevista: ${call.key}` }, 418);
    }
    return route(call);
  }));
  return {
    calls,
    count: (key: string) => calls.filter((c) => c.key === key).length,
    last: (key: string) => calls.filter((c) => c.key === key).at(-1),
  };
};
