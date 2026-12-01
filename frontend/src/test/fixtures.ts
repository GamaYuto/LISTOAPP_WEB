import type {
  ClientRequest,
  FeedService,
  ProviderJob,
  Role,
  UserProfile,
  WindowQuote,
} from '../shared/api/types';

export const makeToken = (role: Role, id = `id-${role}`) =>
  `cabecera.${btoa(JSON.stringify({ id, role }))}.firma`;

export const makeUser = (role: Role, extra: Partial<UserProfile> = {}): UserProfile => ({
  id: `id-${role}`,
  email: `${role.toLowerCase()}@prueba.test`,
  role,
  fullName: { CLIENT: 'Carla Cliente', PROVIDER: 'Tomás Técnico', ADMIN: 'Ana Admin' }[role],
  phone: '600000000',
  address: null,
  documentType: null,
  documentNumber: null,
  isVerified: false,
  avatarUrl: null,
  availableCredits: role === 'PROVIDER' ? 5 : 0,
  frozenCredits: 0,
  rating: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  experiences: [],
  ...extra,
});

const baseService = {
  clientId: 'id-CLIENT',
  providerId: null,
  title: 'Pintar el salón',
  description: 'Dos paredes y el techo',
  category: 'Pintura General de Viviendas',
  priceSuggested: 120,
  status: 'PENDING' as const,
  startedAt: null,
  completedAt: null,
  cancelledAt: null,
  cancelledBy: null,
  cancelReason: null,
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-20T10:00:00.000Z',
};

export const feedService: FeedService = {
  ...baseService,
  id: 'srv-feed',
  client: { id: 'id-CLIENT', firstName: 'Carla', fullName: 'Carla', avatarUrl: null },
};

export const clientRequestWithOffer: ClientRequest = {
  ...baseService,
  id: 'srv-1',
  provider: null,
  offers: [
    {
      id: 'offer-1',
      serviceRequestId: 'srv-1',
      providerId: 'id-PROVIDER',
      priceOffered: 100,
      comment: 'Puedo ir mañana',
      status: 'PENDING',
      createdAt: '2026-11-21T10:00:00.000Z',
      updatedAt: '2026-11-21T10:00:00.000Z',
      provider: {
        id: 'id-PROVIDER',
        fullName: 'Tomás Técnico',
        phone: null,
        email: null,
        rating: null,
        avatarUrl: null,
        isVerified: false,
        experiences: [],
      },
    },
  ],
};

export const acceptedJob: ProviderJob = {
  ...baseService,
  id: 'job-1',
  providerId: 'id-PROVIDER',
  status: 'ACCEPTED',
  client: {
    id: 'id-CLIENT',
    email: 'client@prueba.test',
    fullName: 'Carla Cliente',
    firstName: 'Carla',
    lastName: 'Cliente',
    phone: '600111222',
  },
  offers: [],
};

export const windowQuote: WindowQuote = {
  id: 'quote-1',
  fullName: 'Visitante Prueba',
  email: 'visitante@prueba.test',
  phone: '600333444',
  serviceCategory: 'Ventanas de aluminio',
  details: 'Presupuesto estimado: 200 €',
  dimensions: JSON.stringify([{ description: 'Ventana', dimensions: '120cm x 140cm', quantity: 1 }]),
  imageUrl: null,
  status: 'PENDING',
  createdAt: '2026-11-22T10:00:00.000Z',
  updatedAt: '2026-11-22T10:00:00.000Z',
};
