import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { decimalToNumber, fromPaise, toPaise } from '../../utils/money';
import type { CreateServiceInput, UpdateServiceInput } from './services.validation';

function serializeService<
  T extends {
    id: string;
    code: string | null;
    name: string;
    nameMr: string | null;
    category: string;
    defaultPrice: Parameters<typeof decimalToNumber>[0];
    description: string | null;
    isActive: boolean;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  },
>(svc: T) {
  return {
    id: svc.id,
    code: svc.code,
    name: svc.name,
    nameMr: svc.nameMr,
    category: svc.category,
    defaultPrice: decimalToNumber(svc.defaultPrice),
    description: svc.description,
    isActive: svc.isActive,
    sortOrder: svc.sortOrder,
    createdAt: svc.createdAt,
    updatedAt: svc.updatedAt,
  };
}

export const servicesService = {
  async list(
    shopId: string,
    opts: { includeInactive?: boolean; search?: string; category?: string },
  ) {
    const services = await prisma.serviceCatalog.findMany({
      where: {
        shopId,
        ...(opts.includeInactive ? {} : { isActive: true }),
        ...(opts.category ? { category: opts.category.toUpperCase() } : {}),
        ...(opts.search
          ? {
              OR: [
                { name: { contains: opts.search, mode: 'insensitive' } },
                { nameMr: { contains: opts.search, mode: 'insensitive' } },
                { description: { contains: opts.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });

    return services.map(serializeService);
  },

  async create(shopId: string, input: CreateServiceInput) {
    const duplicate = await prisma.serviceCatalog.findFirst({
      where: {
        shopId,
        name: { equals: input.name, mode: 'insensitive' },
      },
    });
    if (duplicate) {
      throw ApiError.conflict(
        'A service with this name already exists',
        'SERVICE_NAME_EXISTS',
      );
    }

    const maxSort = await prisma.serviceCatalog.aggregate({
      where: { shopId },
      _max: { sortOrder: true },
    });

    const created = await prisma.serviceCatalog.create({
      data: {
        shopId,
        name: input.name,
        nameMr: input.nameMr || null,
        category: input.category,
        defaultPrice: fromPaise(toPaise(input.defaultPrice)),
        description: input.description || null,
        sortOrder: input.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1,
        isActive: true,
      },
    });

    return serializeService(created);
  },

  async update(shopId: string, serviceId: string, input: UpdateServiceInput) {
    const existing = await prisma.serviceCatalog.findFirst({
      where: { id: serviceId, shopId },
    });
    if (!existing) {
      throw ApiError.notFound('Service not found');
    }

    if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.serviceCatalog.findFirst({
        where: {
          shopId,
          id: { not: serviceId },
          name: { equals: input.name, mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw ApiError.conflict(
          'Another service with this name already exists',
          'SERVICE_NAME_EXISTS',
        );
      }
    }

    // NOTE: Updating defaultPrice only updates ServiceCatalog.
    // Historical OrderItem rows retain their own unitPrice & subtotal snapshots.
    const updated = await prisma.serviceCatalog.update({
      where: { id: serviceId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.nameMr !== undefined ? { nameMr: input.nameMr || null } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.defaultPrice !== undefined
          ? { defaultPrice: fromPaise(toPaise(input.defaultPrice)) }
          : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });

    return serializeService(updated);
  },
};
