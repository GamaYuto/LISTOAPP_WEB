// Los enums viven en prisma/schema.prisma (enums nativos de PostgreSQL); aquí solo se reexportan
// para tener una única fuente de verdad.
export { Role, DocumentType, ServiceStatus, OfferStatus, WindowQuoteStatus } from '@prisma/client';
