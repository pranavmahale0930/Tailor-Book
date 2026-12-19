import { OrderStatus, PaymentRecordStatus, type Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import {
  computePaymentStatus,
  decimalToNumber,
  fromPaise,
  paiseToNumber,
  toPaise,
} from '../../utils/money';
import { buildPaginationMeta } from '../../utils/pagination';
import { recalculateOrderFinancials } from './orderFinancials';
import type {
  CreateOrderInput,
  OrderItemInput,
  UpdateOrderInput,
  UpdateOrderStatusInput,
} from './orders.validation';

export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.IN_PROGRESS, OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.IN_PROGRESS]: [OrderStatus.READY, OrderStatus.PENDING, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.DELIVERED, OrderStatus.IN_PROGRESS, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

function parseDateInput(raw: string, fieldName: string): Date {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw ApiError.badRequest(`Invalid ${fieldName}`);
  }
  return date;
}

function isOrderOverdue(order: { status: OrderStatus; expectedDeliveryDate: Date }): boolean {
  if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.CANCELLED) {
    return false;
  }
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return order.expectedDeliveryDate.getTime() < todayStart.getTime();
}

async function resolveOrderItems(
  tx: Prisma.TransactionClient,
  shopId: string,
  customerId: string,
  rawItems: OrderItemInput[],
) {
  const resolved: Array<{
    serviceId: string | null;
    serviceNameSnapshot: string;
    description: string | null;
    quantity: number;
    unitPricePaise: number;
    subtotalPaise: number;
    notes: string | null;
    measurementId: string | null;
    measurementSnapshot: Prisma.InputJsonValue | null;
    sortOrder: number;
  }> = [];

  let totalPaise = 0;

  for (let idx = 0; idx < rawItems.length; idx += 1) {
    const item = rawItems[idx];

    let serviceId: string | null = null;
    let serviceNameSnapshot = item.serviceName?.trim() || '';
    let unitPricePaise = item.unitPrice !== undefined ? toPaise(item.unitPrice) : NaN;

    if (item.serviceId) {
      const svc = await tx.serviceCatalog.findFirst({
        where: { id: item.serviceId, shopId },
      });
      if (!svc) {
        throw ApiError.badRequest(`Selected service not found for item ${idx + 1}`);
      }
      serviceId = svc.id;
      if (!serviceNameSnapshot) {
        serviceNameSnapshot = svc.name;
      }
      if (Number.isNaN(unitPricePaise)) {
        unitPricePaise = toPaise(svc.defaultPrice);
      }
    }

    if (!serviceNameSnapshot) {
      throw ApiError.badRequest(`Service name is required for item ${idx + 1}`);
    }

    if (Number.isNaN(unitPricePaise) || unitPricePaise < 0) {
      throw ApiError.badRequest(`Valid unit price is required for item ${idx + 1}`);
    }

    let measurementId: string | null = null;
    let measurementSnapshot: Prisma.InputJsonValue | null = null;
    if (item.measurementId) {
      const measurement = await tx.measurement.findFirst({
        where: { id: item.measurementId, shopId, customerId },
      });
      if (!measurement) {
        throw ApiError.badRequest(
          `Selected measurement not found for this customer (item ${idx + 1})`,
        );
      }
      measurementId = measurement.id;
      measurementSnapshot = {
        garmentType: measurement.garmentType,
        customGarmentName: measurement.customGarmentName,
        label: measurement.label,
        unit: measurement.unit,
        values: measurement.values as Prisma.InputJsonValue,
        notes: measurement.notes,
        measuredAt: measurement.measuredAt.toISOString(),
      };
    }

    const subtotalPaise = unitPricePaise * item.quantity;
    totalPaise += subtotalPaise;

    resolved.push({
      serviceId,
      serviceNameSnapshot,
      description: item.description?.trim() || null,
      quantity: item.quantity,
      unitPricePaise,
      subtotalPaise,
      notes: item.notes?.trim() || null,
      measurementId,
      measurementSnapshot,
      sortOrder: idx,
    });
  }

  return { resolved, totalPaise };
}

async function generateOrderNumber(tx: Prisma.TransactionClient, shopId: string): Promise<string> {
  const shop = await tx.shop.update({
    where: { id: shopId },
    data: { orderCounter: { increment: 1 } },
    select: { orderCounter: true },
  });
  const year = new Date().getFullYear();
  const seq = String(shop.orderCounter).padStart(4, '0');
  return `TB-${year}-${seq}`;
}

function serializeOrderListItem(order: {
  id: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatus;
  paymentStatus: string;
  orderDate: Date;
  expectedDeliveryDate: Date;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  totalAmount: Prisma.Decimal;
  paidAmount: Prisma.Decimal;
  balanceAmount: Prisma.Decimal;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  customer: { id: string; name: string; phone: string };
  items: Array<{
    id: string;
    serviceNameSnapshot: string;
    quantity: number;
    subtotal: Prisma.Decimal;
  }>;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    customer: order.customer,
    status: order.status,
    paymentStatus: order.paymentStatus,
    orderDate: order.orderDate,
    expectedDeliveryDate: order.expectedDeliveryDate,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    isOverdue: isOrderOverdue(order),
    totalAmount: decimalToNumber(order.totalAmount),
    paidAmount: decimalToNumber(order.paidAmount),
    balanceAmount: decimalToNumber(order.balanceAmount),
    notes: order.notes,
    itemCount: order.items.length,
    totalQuantity: order.items.reduce((sum, i) => sum + i.quantity, 0),
    itemsSummary: order.items.map((i) => `${i.quantity}× ${i.serviceNameSnapshot}`).join(', '),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export const ordersService = {
  async list(
    shopId: string,
    opts: {
      page: number;
      limit: number;
      search?: string;
      status?: OrderStatus;
      paymentStatus?: string;
      customerId?: string;
      overdueOnly?: boolean;
      fromDate?: string;
      toDate?: string;
      sortBy?: 'orderDate' | 'expectedDeliveryDate' | 'totalAmount';
      sortDir?: 'asc' | 'desc';
    },
  ) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const where: Prisma.OrderWhereInput = {
      shopId,
      ...(opts.customerId ? { customerId: opts.customerId } : {}),
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.paymentStatus ? { paymentStatus: opts.paymentStatus as never } : {}),
      ...(opts.overdueOnly
        ? {
            status: { notIn: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
            expectedDeliveryDate: { lt: todayStart },
          }
        : {}),
      ...(opts.fromDate || opts.toDate
        ? {
            orderDate: {
              ...(opts.fromDate ? { gte: parseDateInput(opts.fromDate, 'fromDate') } : {}),
              ...(opts.toDate ? { lte: parseDateInput(opts.toDate, 'toDate') } : {}),
            },
          }
        : {}),
      ...(opts.search
        ? {
            OR: [
              { orderNumber: { contains: opts.search, mode: 'insensitive' } },
              { notes: { contains: opts.search, mode: 'insensitive' } },
              { customer: { name: { contains: opts.search, mode: 'insensitive' } } },
              { customer: { phone: { contains: opts.search.replace(/\D/g, '') || opts.search } } },
            ],
          }
        : {}),
    };

    const sortBy = opts.sortBy || 'orderDate';
    const sortDir = opts.sortDir || 'desc';

    const [total, orders] = await prisma.$transaction([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          items: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              serviceNameSnapshot: true,
              quantity: true,
              subtotal: true,
            },
          },
        },
        orderBy: [{ [sortBy]: sortDir }, { createdAt: 'desc' }],
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return {
      items: orders.map(serializeOrderListItem),
      pagination: buildPaginationMeta(opts.page, opts.limit, total),
    };
  },

  async getById(shopId: string, orderId: string) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, shopId },
      include: {
        customer: {
          select: { id: true, name: true, phone: true, altPhone: true, address: true },
        },
        items: {
          orderBy: { sortOrder: 'asc' },
          include: {
            service: { select: { id: true, name: true, nameMr: true, isActive: true } },
            measurement: {
              select: {
                id: true,
                garmentType: true,
                customGarmentName: true,
                label: true,
                unit: true,
                values: true,
                measuredAt: true,
              },
            },
          },
        },
        payments: {
          orderBy: { paidAt: 'desc' },
          include: {
            recordedBy: { select: { id: true, name: true } },
            reversal: {
              select: {
                id: true,
                type: true,
                effect: true,
                amount: true,
                reason: true,
                adjustedAt: true,
              },
            },
          },
        },
        adjustments: {
          orderBy: { adjustedAt: 'desc' },
          include: {
            recordedBy: { select: { id: true, name: true } },
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'desc' },
          include: {
            changedBy: { select: { id: true, name: true } },
          },
        },
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          include: {
            changedBy: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      customer: order.customer,
      status: order.status,
      allowedNextStatuses: ALLOWED_STATUS_TRANSITIONS[order.status],
      paymentStatus: order.paymentStatus,
      orderDate: order.orderDate,
      expectedDeliveryDate: order.expectedDeliveryDate,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      isOverdue: isOrderOverdue(order),
      totalAmount: decimalToNumber(order.totalAmount),
      paidAmount: decimalToNumber(order.paidAmount),
      balanceAmount: decimalToNumber(order.balanceAmount),
      notes: order.notes,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items: order.items.map((item) => ({
        id: item.id,
        serviceId: item.serviceId,
        serviceNameSnapshot: item.serviceNameSnapshot,
        serviceNameMr: item.service?.nameMr ?? null,
        description: item.description,
        quantity: item.quantity,
        unitPrice: decimalToNumber(item.unitPrice),
        subtotal: decimalToNumber(item.subtotal),
        notes: item.notes,
        measurementId: item.measurementId,
        measurementSnapshot: item.measurementSnapshot,
        sortOrder: item.sortOrder,
      })),
      payments: order.payments.map((payment) => ({
        id: payment.id,
        amount: decimalToNumber(payment.amount),
        method: payment.method,
        status: payment.status,
        paidAt: payment.paidAt,
        referenceId: payment.referenceId,
        notes: payment.notes,
        recordedBy: payment.recordedBy,
        reversal: payment.reversal
          ? {
              ...payment.reversal,
              amount: decimalToNumber(payment.reversal.amount),
            }
          : null,
        createdAt: payment.createdAt,
      })),
      adjustments: order.adjustments.map((adj) => ({
        id: adj.id,
        paymentId: adj.paymentId,
        type: adj.type,
        effect: adj.effect,
        amount: decimalToNumber(adj.amount),
        reason: adj.reason,
        referenceId: adj.referenceId,
        adjustedAt: adj.adjustedAt,
        recordedBy: adj.recordedBy,
      })),
      statusHistory: order.statusHistory,
      auditLogs: order.auditLogs,
    };
  },

  async create(shopId: string, userId: string, input: CreateOrderInput) {
    const expectedDeliveryDate = parseDateInput(
      input.expectedDeliveryDate,
      'expected delivery date',
    );
    const orderDate = input.orderDate
      ? parseDateInput(input.orderDate, 'order date')
      : new Date();

    const createdId = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, shopId },
        select: { id: true },
      });
      if (!customer) {
        throw ApiError.notFound('Customer not found');
      }

      const { resolved, totalPaise } = await resolveOrderItems(
        tx,
        shopId,
        customer.id,
        input.items,
      );

      let advancePaise = 0;
      if (input.advancePayment) {
        advancePaise = toPaise(input.advancePayment.amount);
        if (advancePaise <= 0) {
          throw ApiError.badRequest('Advance payment must be greater than zero');
        }
        if (advancePaise > totalPaise) {
          throw ApiError.badRequest(
            'Advance payment cannot exceed the order total amount',
            'OVERPAYMENT_NOT_ALLOWED',
          );
        }
      }

      const orderNumber = await generateOrderNumber(tx, shopId);
      const balancePaise = totalPaise - advancePaise;
      const paymentStatus = computePaymentStatus(totalPaise, advancePaise, false);

      const order = await tx.order.create({
        data: {
          shopId,
          orderNumber,
          customerId: customer.id,
          status: OrderStatus.PENDING,
          paymentStatus,
          orderDate,
          expectedDeliveryDate,
          totalAmount: fromPaise(totalPaise),
          paidAmount: fromPaise(advancePaise),
          balanceAmount: fromPaise(balancePaise),
          notes: input.notes?.trim() || null,
          createdById: userId,
          items: {
            create: resolved.map((item) => ({
              serviceId: item.serviceId,
              serviceNameSnapshot: item.serviceNameSnapshot,
              description: item.description,
              quantity: item.quantity,
              unitPrice: fromPaise(item.unitPricePaise),
              subtotal: fromPaise(item.subtotalPaise),
              notes: item.notes,
              measurementId: item.measurementId,
              measurementSnapshot: item.measurementSnapshot ?? undefined,
              sortOrder: item.sortOrder,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: OrderStatus.PENDING,
              reason: 'Order created',
              changedById: userId,
            },
          },
          auditLogs: {
            create: {
              action: 'ORDER_CREATED',
              summary: `Order created with ${resolved.length} item(s), total ₹${paiseToNumber(totalPaise).toFixed(2)}`,
              details: {
                itemCount: resolved.length,
                totalAmount: paiseToNumber(totalPaise),
                advanceAmount: paiseToNumber(advancePaise),
              },
              changedById: userId,
            },
          },
        },
        select: { id: true },
      });

      if (input.advancePayment && advancePaise > 0) {
        await tx.payment.create({
          data: {
            shopId,
            orderId: order.id,
            customerId: customer.id,
            amount: fromPaise(advancePaise),
            method: input.advancePayment.method,
            status: PaymentRecordStatus.RECORDED,
            paidAt: orderDate,
            referenceId: input.advancePayment.referenceId?.trim() || null,
            notes: input.advancePayment.notes?.trim() || 'Advance payment',
            idempotencyKey: input.advancePayment.idempotencyKey?.trim() || null,
            recordedById: userId,
          },
        });
      }

      return order.id;
    });

    return this.getById(shopId, createdId);
  },

  async update(shopId: string, userId: string, orderId: string, input: UpdateOrderInput) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findFirst({
        where: { id: orderId, shopId },
        include: { items: true },
      });

      if (!existing) {
        throw ApiError.notFound('Order not found');
      }

      if (existing.status === OrderStatus.CANCELLED) {
        throw ApiError.badRequest(
          'Cancelled orders cannot be edited',
          'ORDER_CANCELLED',
        );
      }

      const previousTotalPaise = toPaise(existing.totalAmount);
      let newTotalPaise = previousTotalPaise;
      const changes: Record<string, unknown> = {};

      if (input.expectedDeliveryDate !== undefined) {
        const nextDate = parseDateInput(
          input.expectedDeliveryDate,
          'expected delivery date',
        );
        changes.expectedDeliveryDate = {
          from: existing.expectedDeliveryDate.toISOString(),
          to: nextDate.toISOString(),
        };
        await tx.order.update({
          where: { id: orderId },
          data: { expectedDeliveryDate: nextDate },
        });
      }

      if (input.notes !== undefined) {
        changes.notesUpdated = true;
        await tx.order.update({
          where: { id: orderId },
          data: { notes: input.notes?.trim() || null },
        });
      }

      if (input.items) {
        const { resolved, totalPaise } = await resolveOrderItems(
          tx,
          shopId,
          existing.customerId,
          input.items,
        );
        newTotalPaise = totalPaise;

        // Replace order items while leaving all Payment & PaymentAdjustment records untouched!
        await tx.orderItem.deleteMany({ where: { orderId } });
        await tx.orderItem.createMany({
          data: resolved.map((item) => ({
            orderId,
            serviceId: item.serviceId,
            serviceNameSnapshot: item.serviceNameSnapshot,
            description: item.description,
            quantity: item.quantity,
            unitPrice: fromPaise(item.unitPricePaise),
            subtotal: fromPaise(item.subtotalPaise),
            notes: item.notes,
            measurementId: item.measurementId,
            measurementSnapshot: item.measurementSnapshot ?? undefined,
            sortOrder: item.sortOrder,
          })),
        });

        changes.totalAmount = {
          from: paiseToNumber(previousTotalPaise),
          to: paiseToNumber(newTotalPaise),
        };
        changes.itemCount = {
          from: existing.items.length,
          to: resolved.length,
        };
      }

      const fin = await recalculateOrderFinancials(tx, orderId, newTotalPaise);

      await tx.orderAuditLog.create({
        data: {
          orderId,
          action: 'ORDER_UPDATED',
          summary: input.reason?.trim()
            ? `Order updated: ${input.reason.trim()}`
            : `Order updated (total ₹${paiseToNumber(fin.totalPaise).toFixed(2)}, paid ₹${paiseToNumber(fin.netPaidPaise).toFixed(2)})`,
          details: changes as Prisma.InputJsonValue,
          changedById: userId,
        },
      });
    });

    return this.getById(shopId, orderId);
  },

  async updateStatus(
    shopId: string,
    userId: string,
    orderId: string,
    input: UpdateOrderStatusInput,
  ) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findFirst({
        where: { id: orderId, shopId },
        select: { id: true, status: true },
      });

      if (!existing) {
        throw ApiError.notFound('Order not found');
      }

      if (existing.status === input.status) {
        return;
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status];
      if (!allowed.includes(input.status)) {
        throw ApiError.badRequest(
          `Cannot change order status from ${existing.status} to ${input.status}`,
          'INVALID_STATUS_TRANSITION',
          { from: existing.status, to: input.status, allowed },
        );
      }

      const now = new Date();
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: input.status,
          ...(input.status === OrderStatus.DELIVERED ? { deliveredAt: now } : {}),
          ...(input.status === OrderStatus.CANCELLED ? { cancelledAt: now } : {}),
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: existing.status,
          toStatus: input.status,
          reason: input.reason?.trim() || null,
          changedById: userId,
        },
      });

      await tx.orderAuditLog.create({
        data: {
          orderId,
          action: 'STATUS_CHANGED',
          summary: `Status changed from ${existing.status} to ${input.status}`,
          details: {
            from: existing.status,
            to: input.status,
            reason: input.reason?.trim() || null,
          },
          changedById: userId,
        },
      });
    });

    return this.getById(shopId, orderId);
  },
};
