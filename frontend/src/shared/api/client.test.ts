import { describe, expect, it, vi } from 'vitest';
import { json, mockApi } from '../../test/fetchMock';
import { ApiError } from './ApiError';
import { MESSAGES, request, setUnauthorizedHandler } from './client';
import { setAuthToken } from './token';

const failure = async (promise: Promise<unknown>): Promise<ApiError> => {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

describe('request', () => {
  it('devuelve los datos y envía el token y el cuerpo JSON', async () => {
    setAuthToken('abc');
    const api = mockApi({ 'POST /services': () => json({ ok: true }, 201) });

    await expect(request('/services', { method: 'POST', json: { title: 'x' } })).resolves.toEqual({ ok: true });

    expect(api.calls[0].headers).toMatchObject({ Authorization: 'Bearer abc', 'Content-Type': 'application/json' });
    expect(api.calls[0].body).toEqual({ title: 'x' });
  });

  it('no envía el token en las peticiones públicas', async () => {
    setAuthToken('abc');
    const api = mockApi({ 'POST /window-quotes': () => json({}, 201) });

    await request('/window-quotes', { method: 'POST', formData: new FormData(), auth: false });

    expect(api.calls[0].headers.Authorization).toBeUndefined();
  });

  it('explica en español que no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = await failure(request('/x'));

    expect(error).toMatchObject({ kind: 'network', status: 0, message: MESSAGES.network });
  });

  it('no muestra errores técnicos cuando llega HTML en lugar de datos', async () => {
    mockApi({ 'GET /x': () => new Response('<!doctype html>', { status: 200 }) });
    expect(await failure(request('/x'))).toMatchObject({ kind: 'parse', message: MESSAGES.unexpected });

    mockApi({ 'GET /x': () => new Response('<h1>Bad gateway</h1>', { status: 502 }) });
    expect(await failure(request('/x'))).toMatchObject({ status: 502, message: MESSAGES.server });
  });

  it('muestra el mensaje del backend y traduce los que llegan en inglés', async () => {
    mockApi({
      'POST /offers': () => json({ message: 'Saldo insuficiente.' }, 402),
      'GET /services/pending': () => json({ message: 'Forbidden: Only providers can view.' }, 403),
    });

    expect(await failure(request('/offers', { method: 'POST', json: {} }))).toMatchObject({
      status: 402,
      message: 'Saldo insuficiente.',
    });
    expect(await failure(request('/services/pending'))).toMatchObject({ status: 403, message: MESSAGES.forbidden });
  });

  it('avisa de sesión rechazada solo si la petición llevaba token', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockApi({
      'POST /auth/login': () => json({ message: 'Invalid credentials' }, 401),
      'GET /auth/me': () => json({ message: 'Sesión inválida' }, 401),
    });

    const login = await failure(request('/auth/login', { method: 'POST', json: {}, auth: false }));
    expect(login.message).toBe('Correo o contraseña incorrectos.');
    expect(onUnauthorized).not.toHaveBeenCalled();

    setAuthToken('viejo');
    const me = await failure(request('/auth/me'));
    expect(me.message).toBe(MESSAGES.sessionExpired);
    expect(onUnauthorized).toHaveBeenCalledWith('viejo');
    setUnauthorizedHandler(null);
  });

  it('corta las peticiones que no responden', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('abort')))),
    ));

    expect(await failure(request('/x', { timeoutMs: 5 }))).toMatchObject({
      kind: 'timeout',
      message: MESSAGES.readTimeout,
    });
    expect(await failure(request('/x', { method: 'POST', json: {}, timeoutMs: 5 }))).toMatchObject({
      message: MESSAGES.writeTimeout,
    });
  });

  it('descarga archivos', async () => {
    mockApi({ 'GET /excel': () => new Response('datos', { status: 200 }) });

    const blob = await request<Blob>('/excel', { responseType: 'blob' });

    expect(await blob.text()).toBe('datos');
  });
});
