import { request } from '../shared/api/client';
import type {
  AddExperienceResponse,
  AuthResponse,
  ClientRequest,
  FeedService,
  LoginResponse,
  OfferRecord,
  ProviderJob,
  ProviderOffer,
  ServiceRecord,
  ServiceStatus,
  UpdateProfileResponse,
  UserProfile,
  WindowQuote,
  WindowQuoteStatus,
} from '../shared/api/types';

export type { ProviderExperience, UserProfile } from '../shared/api/types';

// --- Sesión y perfil ---------------------------------------------------------

export const loginUser = (data: { email: string; password: string }) =>
  request<LoginResponse>('/auth/login', { method: 'POST', json: data, auth: false });

export const registerUser = (data: FormData | Record<string, unknown>) =>
  request<AuthResponse>('/auth/register', {
    method: 'POST',
    auth: false,
    ...(data instanceof FormData ? { formData: data } : { json: data }),
  });

export const getMyProfile = () => request<UserProfile>('/auth/me');

export const addProviderExperience = (formData: FormData) =>
  request<AddExperienceResponse>('/auth/experiences', { method: 'POST', formData });

export const updateProfileAvatar = (formData: FormData) =>
  request<UpdateProfileResponse>('/auth/profile', { method: 'PUT', formData });

// --- Solicitudes de servicio y ofertas ---------------------------------------

export const createServiceRequest = (data: {
  title: string;
  description: string;
  category: string;
  priceSuggested: number;
}) => request<{ message: string; serviceRequest: ServiceRecord }>('/services', { method: 'POST', json: data });

export const getPendingServices = () => request<FeedService[]>('/services/pending');

export const getMyRequests = () => request<ClientRequest[]>('/services/my-requests');

export const getMyJobs = () => request<ProviderJob[]>('/services/my-jobs');

export const updateServiceStatus = (serviceId: string, status: ServiceStatus, reason?: string) =>
  request<ServiceRecord>(`/services/${serviceId}/status`, {
    method: 'PATCH',
    json: { status, ...(reason ? { reason } : {}) },
  });

export const createOffer = (data: { serviceRequestId: string; priceOffered: number; comment: string }) =>
  request<{ message: string; offer: OfferRecord; availableCredits: number; frozenCredits: number }>('/offers', {
    method: 'POST',
    json: data,
  });

export const getMyOffers = () => request<ProviderOffer[]>('/offers/my-offers');

export const acceptOffer = (offerId: string) =>
  request<{ message: string }>(`/offers/${offerId}/accept`, { method: 'PUT' });

// --- Cotizaciones de ventanas ------------------------------------------------

/** Formulario público: no envía la sesión. */
export const createWindowQuote = (formData: FormData) =>
  request<{ message: string; windowQuote: WindowQuote }>('/window-quotes', { method: 'POST', formData, auth: false });

export const getWindowQuotes = () => request<WindowQuote[]>('/window-quotes');

export const updateWindowQuoteStatus = (id: string, status: WindowQuoteStatus) =>
  request<{ message: string; windowQuote: WindowQuote }>(`/window-quotes/${id}/status`, {
    method: 'PATCH',
    json: { status },
  });

export const exportWindowQuotesExcel = () =>
  request<Blob>('/window-quotes/export-excel', { responseType: 'blob', timeoutMs: 60_000 });
