import { act, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MESSAGES } from '../../shared/api/client';
import { clearStoredSession, getAuthToken, setAuthToken } from '../../shared/api/token';
import { json, mockApi } from '../../test/fetchMock';
import { makeToken, makeUser } from '../../test/fixtures';
import { panelRoutes, renderApp, signInAs } from '../../test/renderApp';

const panelText = {
  CLIENT: 'Módulo Cliente',
  PROVIDER: 'Panel de Especialistas',
  ADMIN: 'Gestión de Cotizaciones y Reformas',
} as const;

describe('sesión', () => {
  it.each(['CLIENT', 'PROVIDER', 'ADMIN'] as const)('recupera el panel del rol %s al recargar', async (role) => {
    signInAs(role);
    mockApi(panelRoutes(role));

    renderApp();

    expect(await screen.findByText(panelText[role])).toBeInTheDocument();
  });

  it('inicia sesión guardando solo el token', async () => {
    localStorage.setItem('userName', 'dato antiguo');
    mockApi({
      ...panelRoutes('CLIENT'),
      'POST /auth/login': () => json({ token: makeToken('CLIENT'), user: makeUser('CLIENT') }),
    });
    const user = renderApp();

    await user.click(screen.getAllByRole('button', { name: /iniciar sesión|ingresar|acceder/i })[0]);
    await user.type(await screen.findByLabelText('Correo electrónico'), 'client@prueba.test');
    await user.type(screen.getByLabelText('Contraseña'), 'Secreta2026');
    await user.click(screen.getByRole('button', { name: 'Iniciar Sesión' }));

    expect(await screen.findByText(panelText.CLIENT)).toBeInTheDocument();
    expect(localStorage.length).toBe(1);
    expect(getAuthToken()).toBe(makeToken('CLIENT'));
  });

  it('muestra el error de credenciales sin salir de la pantalla', async () => {
    mockApi({ 'POST /auth/login': () => json({ message: 'Invalid credentials' }, 401) });
    const user = renderApp();

    await user.click(screen.getAllByRole('button', { name: /iniciar sesión|ingresar|acceder/i })[0]);
    await user.type(await screen.findByLabelText('Correo electrónico'), 'x@prueba.test');
    await user.type(screen.getByLabelText('Contraseña'), 'mala');
    await user.click(screen.getByRole('button', { name: 'Iniciar Sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
  });

  it('con el token vencido vuelve al inicio de sesión con un aviso', async () => {
    signInAs('PROVIDER');
    mockApi({ 'GET /auth/me': () => json({ message: 'Sesión inválida' }, 401) });

    renderApp();

    expect(await screen.findByText(MESSAGES.sessionExpired)).toBeInTheDocument();
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
  });

  it('si el token vence mientras se usa la app, cierra la sesión', async () => {
    signInAs('CLIENT');
    mockApi({
      ...panelRoutes('CLIENT'),
      'GET /services/my-requests': () => json({ message: 'Sesión inválida' }, 401),
    });
    const user = renderApp();

    await user.click(await screen.findByRole('button', { name: /Mis Solicitudes y Ofertas/ }));

    expect(await screen.findByText(MESSAGES.sessionExpired)).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
  });

  it('cierra la sesión si el rol cambió desde que se emitió el token', async () => {
    signInAs('CLIENT');
    mockApi({ 'GET /auth/me': () => json(makeUser('ADMIN')) });

    renderApp();

    expect(await screen.findByText(MESSAGES.sessionExpired)).toBeInTheDocument();
  });

  it('si el servidor no responde conserva el token y permite reintentar', async () => {
    signInAs('CLIENT');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const user = renderApp();

    expect(await screen.findByText(MESSAGES.network)).toBeInTheDocument();
    expect(getAuthToken()).not.toBeNull();

    mockApi(panelRoutes('CLIENT'));
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(panelText.CLIENT)).toBeInTheDocument();
  });

  it('al cerrar sesión borra todo y vuelve a la portada', async () => {
    signInAs('ADMIN');
    mockApi(panelRoutes('ADMIN'));
    const user = renderApp();

    await user.click(await screen.findByRole('button', { name: 'Cerrar Sesión' }));

    await waitFor(() => expect(screen.queryByText(panelText.ADMIN)).not.toBeInTheDocument());
    expect(localStorage.length).toBe(0);
  });

  it('cierra la sesión cuando se cierra en otra pestaña', async () => {
    signInAs('ADMIN');
    mockApi(panelRoutes('ADMIN'));
    renderApp();
    await screen.findByText(panelText.ADMIN);

    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    });

    await waitFor(() => expect(screen.queryByText(panelText.ADMIN)).not.toBeInTheDocument());
  });

  it('si la sesión vence en otra pestaña, avisa también en esta', async () => {
    signInAs('ADMIN');
    mockApi(panelRoutes('ADMIN'));
    renderApp();
    await screen.findByText(panelText.ADMIN);

    act(() => {
      clearStoredSession('expired');
      window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    });

    expect(await screen.findByText(MESSAGES.sessionExpired)).toBeInTheDocument();
  });

  it('un cierre voluntario posterior no se confunde con un vencimiento', async () => {
    clearStoredSession('expired');
    signInAs('ADMIN');
    mockApi(panelRoutes('ADMIN'));
    renderApp();
    await screen.findByText(panelText.ADMIN);

    act(() => {
      clearStoredSession();
      window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    });

    await waitFor(() => expect(screen.queryByText(panelText.ADMIN)).not.toBeInTheDocument());
    expect(screen.queryByText(MESSAGES.sessionExpired)).not.toBeInTheDocument();
  });

  it('cambia de panel cuando otra pestaña entra con otra cuenta', async () => {
    signInAs('ADMIN');
    mockApi(panelRoutes('ADMIN'));
    renderApp();
    await screen.findByText(panelText.ADMIN);

    mockApi(panelRoutes('CLIENT'));
    act(() => {
      setAuthToken(makeToken('CLIENT'));
      window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    });

    expect(await screen.findByText(panelText.CLIENT)).toBeInTheDocument();
  });
});
