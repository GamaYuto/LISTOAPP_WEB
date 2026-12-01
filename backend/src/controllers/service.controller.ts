import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { Role, ServiceStatus, OfferStatus } from '../types/enums';
import { AuthRequest } from '../middlewares/auth.middleware';
import { JwtUserPayload } from '../types/auth.types';
import { prisma } from '../lib/prisma';
import { BusinessError } from '../lib/businessError';

interface CreateServiceRequestBody {
  title?: string;
  description?: string;
  category?: string;
  priceSuggested?: number | string;
}

interface UpdateServiceStatusBody {
  status?: string;
  reason?: string;
}

const MAX_CANCEL_REASON_LENGTH = 500;

export const createServiceRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user || user.role !== Role.CLIENT) {
      res.status(403).json({ message: 'Forbidden: Only clients can create service requests.' });
      return;
    }

    const { title, description, category, priceSuggested }: CreateServiceRequestBody = req.body;

    if (!title || !description || !category || priceSuggested === undefined) {
      res.status(400).json({ message: 'title, description, category y priceSuggested son requeridos.' });
      return;
    }

    const numericPrice = Number(priceSuggested);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      res.status(400).json({ message: 'El presupuesto sugerido debe ser un número positivo.' });
      return;
    }

    const newRequest = await prisma.serviceRequest.create({
      data: {
        clientId: user.id,
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        priceSuggested: numericPrice,
        status: ServiceStatus.PENDING,
      },
    });

    res.status(201).json({
      message: 'Service request created successfully',
      serviceRequest: newRequest,
    });
  } catch (error) {
    console.error('Error in createServiceRequest:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/**
 * Feed del técnico: solicitudes PENDING en las que todavía no ha postulado.
 * Nunca incluye email ni teléfono del cliente: ese contacto es lo que el técnico obtiene al ganar con su crédito.
 */
export const getPendingServices = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user || (user.role !== Role.PROVIDER && user.role !== Role.ADMIN)) {
      res.status(403).json({ message: 'Forbidden: Only providers can view the opportunities feed.' });
      return;
    }

    const services = await prisma.serviceRequest.findMany({
      where: {
        status: ServiceStatus.PENDING,
        ...(user.role === Role.PROVIDER ? { offers: { none: { providerId: user.id } } } : {}),
      },
      include: {
        client: {
          select: {
            id: true,
            firstName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // El frontend muestra `fullName`: solo se expone el nombre de pila.
    const withPublicName = services.map((service) => ({
      ...service,
      client: { ...service.client, fullName: service.client.firstName },
    }));

    res.status(200).json(withPublicName);
  } catch (error) {
    console.error('Error in getPendingServices:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getMyRequests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user || user.role !== Role.CLIENT) {
      res.status(403).json({ message: 'Forbidden: Only clients can view their requests.' });
      return;
    }

    const requests = await prisma.serviceRequest.findMany({
      where: { clientId: user.id },
      include: {
        provider: {
          select: {
            id: true,
            email: true,
            fullName: true,
            firstName: true,
            lastName: true,
            phone: true,
            rating: true,
            avatarUrl: true,
            isVerified: true,
          },
        },
        offers: {
          include: {
            provider: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                email: true,
                avatarUrl: true,
                isVerified: true,
                rating: true,
                experiences: {
                  orderBy: { createdAt: 'desc' },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // El cliente ve perfil, valoración y experiencia de cada técnico, pero su teléfono y email
    // solo cuando acepta su oferta (evita que el contacto se haga por fuera de la plataforma).
    const sanitized = requests.map((request) => ({
      ...request,
      offers: request.offers.map((offer) =>
        offer.status === OfferStatus.ACCEPTED
          ? offer
          : { ...offer, provider: { ...offer.provider, phone: null, email: null } }
      ),
    }));

    res.status(200).json(sanitized);
  } catch (error) {
    console.error('Error in getMyRequests:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/** Trabajos asignados al técnico: aquí sí ve el contacto del cliente (ya ganó la oferta). */
export const getMyJobs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user || user.role !== Role.PROVIDER) {
      res.status(403).json({ message: 'Forbidden: Only providers can view their jobs.' });
      return;
    }

    const jobs = await prisma.serviceRequest.findMany({
      where: { providerId: user.id },
      include: {
        client: {
          select: {
            id: true,
            email: true,
            fullName: true,
            firstName: true,
            lastName: true,
            phone: true,
            avatarUrl: true,
          },
        },
        offers: {
          where: { providerId: user.id, status: OfferStatus.ACCEPTED },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.status(200).json(jobs);
  } catch (error) {
    console.error('Error in getMyJobs:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

type Actor = 'CLIENT_OWNER' | 'ASSIGNED_PROVIDER' | 'ADMIN';

/** Desde qué estados puede cada actor llevar la solicitud a cada estado destino. */
const TRANSITIONS: Partial<Record<ServiceStatus, Partial<Record<Actor, ServiceStatus[]>>>> = {
  [ServiceStatus.IN_PROGRESS]: {
    ASSIGNED_PROVIDER: [ServiceStatus.ACCEPTED],
  },
  [ServiceStatus.COMPLETED]: {
    ASSIGNED_PROVIDER: [ServiceStatus.IN_PROGRESS],
    // El cliente confirma "trabajo recibido": también si el técnico olvidó pulsar "Iniciar".
    CLIENT_OWNER: [ServiceStatus.ACCEPTED, ServiceStatus.IN_PROGRESS],
  },
  [ServiceStatus.CANCELLED]: {
    CLIENT_OWNER: [ServiceStatus.PENDING, ServiceStatus.ACCEPTED],
    ASSIGNED_PROVIDER: [ServiceStatus.ACCEPTED],
    ADMIN: [ServiceStatus.PENDING, ServiceStatus.ACCEPTED, ServiceStatus.IN_PROGRESS],
  },
};

const resolveActor = (
  user: JwtUserPayload,
  service: { clientId: string; providerId: string | null }
): Actor | null => {
  if (user.role === Role.ADMIN) return 'ADMIN';
  if (user.role === Role.CLIENT && service.clientId === user.id) return 'CLIENT_OWNER';
  if (user.role === Role.PROVIDER && service.providerId === user.id) return 'ASSIGNED_PROVIDER';
  return null;
};

/**
 * Cambio de estado del ciclo de vida:
 * - IN_PROGRESS: el técnico asignado, desde ACCEPTED.
 * - COMPLETED: el técnico asignado desde IN_PROGRESS, o el cliente (confirmación) desde ACCEPTED o IN_PROGRESS.
 * - CANCELLED: el cliente desde PENDING o ACCEPTED; el técnico asignado desde ACCEPTED; el admin salvo si ya terminó.
 *
 * Créditos al cancelar:
 * - Las ofertas aún pendientes se rechazan y su crédito retenido se devuelve.
 * - Si ya había técnico asignado y cancela el cliente o el admin, se le devuelve el crédito que se le cobró.
 *   Si cancela el propio técnico, no se le devuelve.
 */
export const updateServiceStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    const id = req.params.id as string;
    const { status, reason }: UpdateServiceStatusBody = req.body;

    if (!user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const target = status as ServiceStatus | undefined;
    if (!target || !TRANSITIONS[target]) {
      res.status(400).json({
        message: status === ServiceStatus.ACCEPTED
          ? 'Para asignar un técnico, el cliente debe aceptar su oferta.'
          : 'Estado no válido. Usa IN_PROGRESS, COMPLETED o CANCELLED.',
      });
      return;
    }

    const service = await prisma.serviceRequest.findUnique({
      where: { id },
      select: { id: true, clientId: true, providerId: true, status: true },
    });

    if (!service) {
      res.status(404).json({ message: 'Service request not found.' });
      return;
    }

    const actor = resolveActor(user, service);
    const allowedFrom = actor ? TRANSITIONS[target]?.[actor] : undefined;

    if (!actor || !allowedFrom) {
      res.status(403).json({ message: 'No tienes permiso para realizar este cambio en la solicitud.' });
      return;
    }

    if (!allowedFrom.includes(service.status)) {
      const message = target === ServiceStatus.CANCELLED && service.status === ServiceStatus.IN_PROGRESS
        ? 'El servicio ya está en curso; contacta con soporte para cancelarlo.'
        : `No se puede pasar de ${service.status} a ${target}.`;
      res.status(400).json({ message });
      return;
    }

    const now = new Date();
    const data: Prisma.ServiceRequestUpdateManyMutationInput = { status: target };
    if (target === ServiceStatus.IN_PROGRESS) data.startedAt = now;
    if (target === ServiceStatus.COMPLETED) data.completedAt = now;
    if (target === ServiceStatus.CANCELLED) {
      data.cancelledAt = now;
      data.cancelledBy = user.role;
      data.cancelReason = typeof reason === 'string' && reason.trim() !== ''
        ? reason.trim().slice(0, MAX_CANCEL_REASON_LENGTH)
        : null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      // El filtro por estado va en el propio UPDATE: dos peticiones simultáneas no aplican el cambio dos veces.
      const { count } = await tx.serviceRequest.updateMany({
        where: { id, status: { in: allowedFrom } },
        data,
      });
      if (count !== 1) {
        throw new BusinessError(409, 'La solicitud cambió de estado. Actualiza la página e inténtalo de nuevo.');
      }

      if (target === ServiceStatus.CANCELLED) {
        // 1. Devolver el crédito retenido de las ofertas que seguían pendientes.
        const pendingOffers = await tx.offer.findMany({
          where: { serviceRequestId: id, status: OfferStatus.PENDING },
          select: { id: true, providerId: true },
        });
        for (const offer of pendingOffers) {
          await tx.user.update({
            where: { id: offer.providerId },
            data: { frozenCredits: { decrement: 1 }, availableCredits: { increment: 1 } },
          });
        }
        await tx.offer.updateMany({
          where: { serviceRequestId: id, status: OfferStatus.PENDING },
          data: { status: OfferStatus.REJECTED },
        });

        // 2. Devolver al técnico asignado el crédito cobrado si la cancelación no es culpa suya.
        if (service.providerId && actor !== 'ASSIGNED_PROVIDER') {
          await tx.user.update({
            where: { id: service.providerId },
            data: { availableCredits: { increment: 1 } },
          });
        }
      }

      return tx.serviceRequest.findUniqueOrThrow({ where: { id } });
    });

    res.status(200).json(updated);
  } catch (error) {
    if (error instanceof BusinessError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    console.error('Error in updateServiceStatus:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
