import { OrderStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { decimalToNumber, normalizePhone, paiseToNumber, toPaise } from '../../utils/money';
import { buildPaginationMeta } from '../../utils/pagination';
import type { CreateCustomerInput, UpdateCustomerInput } from './customers.validation';

function summarizeCustomerOrders(
  orders: Array<{
    status: OrderStatus;
    totalAmount: Parameters<typeof decimalToNumber>[0];
    paidAmount: Parameters<typeof decimalToNumber>[0];
    balanceAmount: Parameters<typeof decimalToNumber>[0];
  }>,
) {
  let totalOrderValuePaise = 0;
  let totalPaidPaise = 0;
  let outstandingPaise = 0;
  let activeOrders = 0;

  for (const order of orders) {
    const paid = toPaise(order.paidAmount ?? 0);
    totalPaidPaise += paid;

    if (order.status !== OrderStatus.CANCELLED) {
      const total = toPaise(order.totalAmount ?? 0);
      totalOrderValuePaise += total;
      const balance = total - paid;
      if (balance > 0) outstandingPaise += balance;
      if (order.status !== OrderStatus.DELIVERED) {
        activeOrders += 1;
      }
    }
  }

  return {
    totalOrders: orders.length,
    activeOrders,
    totalOrderValue: paiseToNumber(totalOrderValuePaise),
    totalPaid: paiseToNumber(totalPaidPaise),
    outstandingBalance: paiseToNumber(outstandingPaise),
  };
}

export const customersService = {
  async list(
    shopId: string,
    opts: { page: number; limit: number; search?: string; withBalanceOnly?: boolean },
  ) {
    const where = {
      shopId,
      isActive: true,
      ...(opts.search
        ? {
            OR: [
              { name: { contains: opts.search, mode: 'insensitive' as const } },
              { phone: { contains: normalizePhone(opts.search) || opts.search } },
              { altPhone: { contains: normalizePhone(opts.search) || opts.search } },
            ],
          }
        : {}),
      ...(opts.withBalanceOnly
        ? {
            orders: {
              some: {
                status: { not: OrderStatus.CANCELLED },
                balanceAmount: { gt: 0 },
              },
            },
          }
        : {}),
    };

    const [total, customers] = await prisma.$transaction([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        include: {
          orders: {
            select: {
              status: true,
              totalAmount: true,
              paidAmount: true,
              balanceAmount: true,
            },
          },
          _count: {
            select: { measurements: true },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    const items = customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      altPhone: customer.altPhone,
      address: customer.address,
      notes: customer.notes,
      isActive: customer.isActive,
      measurementCount: customer._count.measurements,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      ...summarizeCustomerOrders(customer.orders),
    }));

    return {
      items,
      pagination: buildPaginationMeta(opts.page, opts.limit, total),
    };
  },

  async checkPhone(shopId: string, rawPhone: string, excludeId?: string) {
    const phone = normalizePhone(rawPhone);
    if (phone.length < 10) {
      return { exists: false, customer: null };
    }
    const existing = await prisma.customer.findFirst({
      where: {
        shopId,
        phone,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
      },
    });
    return {
      exists: Boolean(existing),
      customer: existing,
    };
  },

  async getById(shopId: string, customerId: string) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, shopId },
      include: {
        orders: {
          include: {
            items: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                serviceNameSnapshot: true,
                quantity: true,
                unitPrice: true,
                subtotal: true,
              },
            },
          },
          orderBy: { orderDate: 'desc' },
        },
        payments: {
          include: {
            order: { select: { id: true, orderNumber: true } },
            reversal: {
              select: { id: true, type: true, amount: true, reason: true, adjustedAt: true },
            },
          },
          orderBy: { paidAt: 'desc' },
        },
        measurements: {
          orderBy: [{ garmentType: 'asc' }, { measuredAt: 'desc' }],
        },
      },
    });

    if (!customer) {
      throw ApiError.notFound('Customer not found');
    }

    const summary = summarizeCustomerOrders(customer.orders);

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      altPhone: customer.altPhone,
      address: customer.address,
      notes: customer.notes,
      isActive: customer.isActive,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      summary,
      orders: customer.orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        orderDate: order.orderDate,
        expectedDeliveryDate: order.expectedDeliveryDate,
        deliveredAt: order.deliveredAt,
        totalAmount: decimalToNumber(order.totalAmount),
        paidAmount: decimalToNumber(order.paidAmount),
        balanceAmount: decimalToNumber(order.balanceAmount),
        itemCount: order.items.length,
        items: order.items.map((item) => ({
          ...item,
          unitPrice: decimalToNumber(item.unitPrice),
          subtotal: decimalToNumber(item.subtotal),
        })),
      })),
      payments: customer.payments.map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        orderNumber: payment.order.orderNumber,
        amount: decimalToNumber(payment.amount),
        method: payment.method,
        status: payment.status,
        paidAt: payment.paidAt,
        referenceId: payment.referenceId,
        notes: payment.notes,
        reversal: payment.reversal
          ? {
              ...payment.reversal,
              amount: decimalToNumber(payment.reversal.amount),
            }
          : null,
      })),
      measurements: customer.measurements,
    };
  },

  async create(shopId: string, input: CreateCustomerInput) {
    const existing = await prisma.customer.findUnique({
      where: { shopId_phone: { shopId, phone: input.phone } },
      select: { id: true, name: true, phone: true },
    });

    if (existing) {
      throw ApiError.conflict(
        `A customer with this mobile number already exists (${existing.name})`,
        'DUPLICATE_CUSTOMER_PHONE',
        { existingCustomer: existing },
      );
    }

    const customer = await prisma.customer.create({
      data: {
        shopId,
        name: input.name,
        phone: input.phone,
        altPhone: input.altPhone || null,
        address: input.address || null,
        notes: input.notes || null,
      },
    });

    return {
      ...customer,
      totalOrders: 0,
      activeOrders: 0,
      totalOrderValue: 0,
      totalPaid: 0,
      outstandingBalance: 0,
      measurementCount: 0,
    };
  },

  async update(shopId: string, customerId: string, input: UpdateCustomerInput) {
    const existing = await prisma.customer.findFirst({
      where: { id: customerId, shopId },
    });
    if (!existing) {
      throw ApiError.notFound('Customer not found');
    }

    if (input.phone && input.phone !== existing.phone) {
      const duplicate = await prisma.customer.findFirst({
        where: { shopId, phone: input.phone, id: { not: customerId } },
        select: { id: true, name: true, phone: true },
      });
      if (duplicate) {
        throw ApiError.conflict(
          `Another customer already uses this mobile number (${duplicate.name})`,
          'DUPLICATE_CUSTOMER_PHONE',
          { existingCustomer: duplicate },
        );
      }
    }

    return prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.altPhone !== undefined ? { altPhone: input.altPhone || null } : {}),
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  },
};
