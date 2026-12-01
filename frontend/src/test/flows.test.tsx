import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { json, mockApi } from './fetchMock';
import { acceptedJob, clientRequestWithOffer, feedService, windowQuote } from './fixtures';
import { panelRoutes, renderApp, signInAs } from './renderApp';

/** Comportamiento principal de cada rol: debe seguir funcionando tras reorganizar el código. */
describe('cliente', () => {
  it('publica una solicitud en tres pasos; Enter no la publica antes de tiempo', async () => {
    signInAs('CLIENT');
    const api = mockApi({
      ...panelRoutes('CLIENT'),
      'POST /services': () => json({ message: 'ok', serviceRequest: {} }, 201),
    });
    const user = renderApp();

    const title = await screen.findByPlaceholderText(/Ej\. Limpieza a fondo/);
    await user.type(title, 'Pintar el salón{Enter}');
    const description = screen.getByPlaceholderText(/Detalla las zonas/);
    expect(api.count('POST /services')).toBe(0);

    await user.type(description, 'Dos paredes');
    await user.type(screen.getByRole('spinbutton'), '{Enter}');
    expect(api.count('POST /services')).toBe(0);

    await user.click(screen.getByRole('button', { name: /Publicar Solicitud/ }));

    expect(await screen.findByText('¡Solicitud publicada exitosamente!')).toBeInTheDocument();
    expect(api.last('POST /services')?.body).toMatchObject({ title: 'Pintar el salón', priceSuggested: 45 });
  });

  it('acepta una oferta recibida', async () => {
    signInAs('CLIENT');
    const api = mockApi({
      ...panelRoutes('CLIENT'),
      'GET /services/my-requests': () => json([clientRequestWithOffer]),
      'PUT /offers/offer-1/accept': () => json({ message: 'ok' }),
    });
    const user = renderApp();

    await user.click(await screen.findByRole('button', { name: /Mis Solicitudes y Ofertas/ }));
    await user.click(await screen.findByRole('button', { name: /Aceptar/ }));

    await waitFor(() => expect(api.count('PUT /offers/offer-1/accept')).toBe(1));
    await waitFor(() => expect(api.count('GET /services/my-requests')).toBeGreaterThan(1));
  });
});

describe('técnico', () => {
  it('envía una oferta desde el feed', async () => {
    signInAs('PROVIDER');
    const api = mockApi({
      ...panelRoutes('PROVIDER'),
      'GET /services/pending': () => json([feedService]),
      'POST /offers': () => json({ message: 'ok', offer: {}, availableCredits: 4, frozenCredits: 1 }, 201),
    });
    const user = renderApp();
    await screen.findByText('Pintar el salón');
    await screen.findByText('5 Cr.');

    await user.click(screen.getByRole('button', { name: /Oferta|Postular/ }));
    await user.click(screen.getByRole('button', { name: /Enviar Propuesta al Cliente/ }));

    await waitFor(() => expect(api.count('POST /offers')).toBe(1));
    expect(api.last('POST /offers')?.body).toMatchObject({ serviceRequestId: 'srv-feed', priceOffered: 120 });
    expect(await screen.findByText(/ha sido enviada al cliente/)).toBeInTheDocument();
  });

  it('inicia un trabajo asignado', async () => {
    signInAs('PROVIDER');
    const api = mockApi({
      ...panelRoutes('PROVIDER'),
      'GET /services/my-jobs': () => json([acceptedJob]),
      'PATCH /services/job-1/status': () => json({ ...acceptedJob, status: 'IN_PROGRESS' }),
    });
    const user = renderApp();

    await user.click((await screen.findAllByRole('button', { name: /Mis Trabajos/ }))[0]);
    await user.click(await screen.findByRole('button', { name: /Iniciar Trabajo/ }));

    await waitFor(() => expect(api.last('PATCH /services/job-1/status')?.body).toEqual({ status: 'IN_PROGRESS' }));
  });
});

describe('administrador', () => {
  it('cambia el estado de una cotización', async () => {
    signInAs('ADMIN');
    const api = mockApi({
      ...panelRoutes('ADMIN'),
      'GET /window-quotes': () => json([windowQuote]),
      'PATCH /window-quotes/quote-1/status': () => json({ message: 'ok', windowQuote }),
    });
    const user = renderApp();

    await user.click(await screen.findByRole('button', { name: /Ver detalle/ }));
    await user.selectOptions(screen.getByRole('combobox'), 'QUOTED');

    await waitFor(() =>
      expect(api.last('PATCH /window-quotes/quote-1/status')?.body).toEqual({ status: 'QUOTED' }),
    );
    expect(await screen.findByText('Cotizadas (1)')).toBeInTheDocument();
  });

  it('abre el panel aunque una cotización traiga medidas mal formadas', async () => {
    signInAs('ADMIN');
    mockApi({
      ...panelRoutes('ADMIN'),
      'GET /window-quotes': () => json([{ ...windowQuote, dimensions: '[null,{"description":{}}]' }]),
    });
    const user = renderApp();

    await user.click(await screen.findByRole('button', { name: /Ver detalle/ }));

    expect(screen.getByText('Visitante Prueba')).toBeInTheDocument();
    expect(screen.queryByText('Algo ha fallado')).not.toBeInTheDocument();
  });
});
