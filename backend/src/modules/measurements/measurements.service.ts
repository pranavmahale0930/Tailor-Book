import type { GarmentType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import {
  cleanMeasurementValues,
  type CreateMeasurementInput,
  type UpdateMeasurementInput,
} from './measurements.validation';

export const measurementsService = {
  async list(
    shopId: string,
    opts: { customerId?: string; garmentType?: GarmentType },
  ) {
    return prisma.measurement.findMany({
      where: {
        shopId,
        ...(opts.customerId ? { customerId: opts.customerId } : {}),
        ...(opts.garmentType ? { garmentType: opts.garmentType } : {}),
      },
      include: {
        customer: {
          select: { id: true, name: true, phone: true },
        },
        _count: {
          select: { orderItems: true },
        },
      },
      orderBy: [{ measuredAt: 'desc' }, { createdAt: 'desc' }],
    });
  },

  async getById(shopId: string, measurementId: string) {
    const measurement = await prisma.measurement.findFirst({
      where: { id: measurementId, shopId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        orderItems: {
          select: {
            id: true,
            serviceNameSnapshot: true,
            order: { select: { id: true, orderNumber: true, orderDate: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });
    if (!measurement) {
      throw ApiError.notFound('Measurement record not found');
    }
    return measurement;
  },

  async create(shopId: string, userId: string, input: CreateMeasurementInput) {
    const customer = await prisma.customer.findFirst({
      where: { id: input.customerId, shopId },
      select: { id: true },
    });
    if (!customer) {
      throw ApiError.notFound('Customer not found');
    }

    const cleanedValues = cleanMeasurementValues(input.garmentType, input.values);
    if (Object.keys(cleanedValues).length === 0) {
      throw ApiError.badRequest('Enter at least one valid measurement value');
    }

    return prisma.measurement.create({
      data: {
        shopId,
        customerId: input.customerId,
        garmentType: input.garmentType,
        customGarmentName:
          input.garmentType === 'CUSTOM' ? input.customGarmentName?.trim() || null : null,
        label: input.label?.trim() || null,
        unit: input.unit,
        values: cleanedValues,
        notes: input.notes?.trim() || null,
        measuredAt: input.measuredAt ? new Date(input.measuredAt) : new Date(),
        createdById: userId,
      },
    });
  },

  async update(shopId: string, measurementId: string, input: UpdateMeasurementInput) {
    const existing = await prisma.measurement.findFirst({
      where: { id: measurementId, shopId },
    });
    if (!existing) {
      throw ApiError.notFound('Measurement record not found');
    }

    let cleanedValues: Record<string, number | string> | undefined;
    if (input.values) {
      cleanedValues = cleanMeasurementValues(existing.garmentType, input.values);
      if (Object.keys(cleanedValues).length === 0) {
        throw ApiError.badRequest('Enter at least one valid measurement value');
      }
    }

    return prisma.measurement.update({
      where: { id: measurementId },
      data: {
        ...(input.customGarmentName !== undefined
          ? { customGarmentName: input.customGarmentName?.trim() || null }
          : {}),
        ...(input.label !== undefined ? { label: input.label?.trim() || null } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(cleanedValues !== undefined ? { values: cleanedValues } : {}),
        ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
        ...(input.measuredAt !== undefined ? { measuredAt: new Date(input.measuredAt) } : {}),
      },
    });
  },
};
