// Formas de las respuestas del backend (ver backend/prisma/schema.prisma y los `select` de cada controlador).

export type Role = 'CLIENT' | 'PROVIDER' | 'ADMIN';
export type ServiceStatus = 'PENDING' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type WindowQuoteStatus = 'PENDING' | 'QUOTED' | 'ACCEPTED' | 'REJECTED';

export interface ProviderExperience {
  id: string;
  providerId: string;
  companyName: string;
  duration: string;
  period: string;
  description: string;
  testimonyPhotos: string;
  createdAt: string;
}

/** GET /auth/me */
export interface UserProfile {
  id: string;
  email: string;
  role: Role;
  fullName: string | null;
  phone: string | null;
  address: string | null;
  documentType: 'DNI' | 'NIE' | 'PASSPORT' | null;
  documentNumber: string | null;
  isVerified: boolean;
  avatarUrl: string | null;
  availableCredits: number;
  frozenCredits: number;
  rating: number | null;
  createdAt: string;
  updatedAt: string;
  experiences?: ProviderExperience[];
}

/** Usuario resumido que devuelven login y registro. */
export interface AuthUserSummary {
  id: string;
  email: string;
  role: Role;
  fullName: string | null;
  phone: string | null;
  availableCredits: number;
  frozenCredits: number;
  isVerified: boolean;
  avatarUrl: string | null;
}

export interface AuthResponse {
  message: string;
  user: AuthUserSummary;
}

export interface LoginResponse extends AuthResponse {
  token: string;
}

export interface AddExperienceResponse {
  message: string;
  experience: ProviderExperience;
}

export interface UpdateProfileResponse {
  message: string;
  user: Partial<UserProfile>;
}

export interface ServiceRecord {
  id: string;
  clientId: string;
  providerId: string | null;
  title: string;
  description: string;
  category: string;
  priceSuggested: number;
  status: ServiceStatus;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelledBy: Role | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfferRecord {
  id: string;
  serviceRequestId: string;
  providerId: string;
  priceOffered: number;
  comment: string | null;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
}

/** Contacto del cliente: email y teléfono llegan vacíos hasta que acepta la oferta del técnico. */
export interface ClientContact {
  id: string;
  email: string | null;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  avatarUrl?: string | null;
}

export interface ProviderInfo {
  id: string;
  fullName: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone: string | null;
  email: string | null;
  rating: number | null;
  avatarUrl: string | null;
  isVerified: boolean;
  experiences?: ProviderExperience[];
}

/** GET /services/pending */
export interface FeedService extends ServiceRecord {
  client: { id: string; firstName: string | null; fullName: string | null; avatarUrl: string | null };
}

/** GET /services/my-requests */
export interface ClientRequest extends ServiceRecord {
  provider: ProviderInfo | null;
  offers: (OfferRecord & { provider: ProviderInfo })[];
}

/** GET /services/my-jobs */
export interface ProviderJob extends ServiceRecord {
  client: ClientContact;
  offers: OfferRecord[];
}

/** GET /offers/my-offers */
export interface ProviderOffer extends OfferRecord {
  serviceRequest: ServiceRecord & { client: ClientContact };
}

export interface WindowQuote {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  serviceCategory: string;
  details: string | null;
  dimensions: string | null;
  imageUrl: string | null;
  status: WindowQuoteStatus;
  createdAt: string;
  updatedAt: string;
}
