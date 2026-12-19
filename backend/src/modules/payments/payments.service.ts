import {
  AdjustmentEffect,
  AdjustmentType,
  PaymentRecordStatus,
  type Prisma,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { decimalToNumber, fromPaise, paiseToNumber, toPaise } from '../../utils/money';
import { buildPaginationMeta } from '../../utils/pagination';
import { recalculateOrderFinancials } from '../orders/orderFinancials';
import type {
  CreateAdjustmentInput,
  CreatePaymentInput,
  ReversePaymentInput,
} from './payments.validation';

function parseDate(raw?: string): Date {
  if (!raw) return new Date();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw ApiError.badRequest('Invalid date value');
  }
  return parsed;
}

export const paymentsService = {
  async list(
    shopId: string,
    opts: {
      page: number;
      limit: number;
      orderId?: string;
      customerId?: string;
      method?: string;
      fromDate?: string;
      toDate?: string;
    },
  ) {
    const where: Prisma.PaymentWhereInput = {
      shopId,
      ...(opts.orderId ? { orderId: opts.orderId } : {}),
      ...(opts.customerId ? { customerId: opts.customerId } : {}),
      ...(opts.method ? { method: opts.method as never } : {}),
      ...(opts.fromDate || opts.toDate
        ? {
            paidAt: {
              ...(opts.fromDate ? { gte: parseDate(opts.fromDate) } : {}),
              ...(opts.toDate ? { lte: parseDate(opts.toDate) } : {}),
            },
          }
        : {}),
    };

    const [total, payments] = await prisma.$transaction([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        include: {
          order: { select: { id: true, orderNumber: true, totalAmount: true, balanceAmount: true } },
          customer: { select: { id: true, name: true, phone: true } },
          recordedBy: { select: { id: true, name: true } },
          reversal: {
            select: { id: true, type: true, amount: true, reason: true, adjustedAt: true },
          },
        },
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return {
      items: payments.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderNumber: p.order.orderNumber,
        orderTotal: decimalToNumber(p.order.totalAmount),
        orderBalance: decimalToNumber(p.order.balanceAmount),
        customer: p.customer,
        amount: decimalToNumber(p.amount),
        method: p.method,
        status: p.status,
        paidAt: p.paidAt,
        referenceId: p.referenceId,
        notes: p.notes,
        recordedBy: p.recordedBy,
        reversal: p.reversal ? { ...p.reversal, amount: decimalToNumber(p.reversal.amount) } : null,
      })),
      pagination: buildPaginationMeta(opts.page, opts.limit, total),
    };
  },

  async create(shopId: string, userId: string, input: CreatePaymentInput) {
    // Check idempotency key first to avoid duplicate submissions
    if (input.idempotencyKey) {
      const existing = await prisma.payment.findUnique({
        where: {
          shopId_idempotencyKey: {
            shopId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              totalAmount: true,
              paidAmount: true,
              balanceAmount: true,
              paymentStatus: true,
            },
          },
        },
      });
      if (existing) {
        return {
          duplicate: true,
          payment: {
            id: existing.id,
            orderId: existing.orderId,
            amount: decimalToNumber(existing.amount),
            method: existing.method,
            status: existing.status,
            paidAt: existing.paidAt,
            referenceId: existing.referenceId,
            notes: existing.notes,
          },
          order: {
            ...existing.order,
            totalAmount: decimalToNumber(existing.order.totalAmount),
            paidAmount: decimalToNumber(existing.order.paidAmount),
            balanceAmount: decimalToNumber(existing.order.balanceAmount),
          },
        };
      }
    }

    const amountPaise = toPaise(input.amount);
    if (amountPaise <= 0) {
      throw ApiError.badRequest('Payment amount must be greater than zero');
    }

    const paidAt = parseDate(input.paidAt);

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: input.orderId, shopId },
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          status: true,
          totalAmount: true,
          paidAmount: true,
          balanceAmount: true,
        },
      });

      if (!order) {
        throw ApiError.notFound('Order not found');
      }

      // Compute current authoritative balance inside transaction before recording
      const current = await recalculateOrderFinancials(tx, order.id);

      if (!input.allowOverpayment && current.balancePaise >= 0 && amountPaise > current.balancePaise) {
        throw ApiError.badRequest(
          `Amount exceeds remaining balance of ₹${paiseToNumber(current.balancePaise).toFixed(2)}`,
          'AMOUNT_EXCEEDS_BALANCE',
          {
            remainingBalance: paiseToNumber(current.balancePaise),
            attemptedAmount: paiseToNumber(amountPaise),
          },
        );
      }

      const payment = await tx.payment.create({
        data: {
          shopId,
          orderId: order.id,
          customerId: order.customerId,
          amount: fromPaise(amountPaise),
          method: input.method,
          status: PaymentRecordStatus.RECORDED,
          paidAt,
          referenceId: input.referenceId?.trim() || null,
          notes: input.notes?.trim() || null,
          idempotencyKey: input.idempotencyKey || null,
          recordedById: userId,
        },
      });

      const updated = await recalculateOrderFinancials(tx, order.id);

      await tx.orderAuditLog.create({
        data: {
          orderId: order.id,
          action: 'PAYMENT_RECORDED',
          summary: `Payment of ₹${paiseToNumber(amountPaise).toFixed(2)} recorded via ${input.method}`,
          details: {
            paymentId: payment.id,
            amount: paiseToNumber(amountPaise),
            method: input.method,
            referenceId: payment.referenceId,
            newBalance: paiseToNumber(updated.balancePaise),
          },
          changedById: userId,
        },
      });

      return {
        duplicate: false,
        payment: {
          id: payment.id,
          orderId: payment.orderId,
          amount: decimalToNumber(payment.amount),
          method: payment.method,
          status: payment.status,
          paidAt: payment.paidAt,
          referenceId: payment.referenceId,
          notes: payment.notes,
        },
        order: {
          id: updated.order.id,
          orderNumber: order.orderNumber,
          totalAmount: paiseToNumber(updated.totalPaise),
          paidAmount: paiseToNumber(updated.netPaidPaise),
          balanceAmount: paiseToNumber(updated.balancePaise),
          paymentStatus: updated.paymentStatus,
        },
      };
    });
  },

  async reversePayment(
    shopId: string,
    userId: string,
    paymentId: string,
    input: ReversePaymentInput,
  ) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { id: paymentId, shopId },
        include: {
          reversal: true,
          order: { select: { id: true, orderNumber: true } },
        },
      });

      if (!payment) {
        throw ApiError.notFound('Payment record not found');
      }

      if (payment.status === PaymentRecordStatus.REVERSED || payment.reversal) {
        throw ApiError.conflict(
          'This payment has already been reversed',
          'PAYMENT_ALREADY_REVERSED',
        );
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentRecordStatus.REVERSED },
      });

      const adjustment = await tx.paymentAdjustment.create({
        data: {
          shopId,
          orderId: payment.orderId,
          paymentId: payment.id,
          type: AdjustmentType.REVERSAL,
          effect: AdjustmentEffect.DECREASE_COLLECTED,
          amount: payment.amount,
          reason: input.reason.trim(),
          referenceId: input.referenceId?.trim() || null,
          adjustedAt: new Date(),
          recordedById: userId,
        },
      });

      const updated = await recalculateOrderFinancials(tx, payment.orderId);

      await tx.orderAuditLog.create({
        data: {
          orderId: payment.orderId,
          action: 'PAYMENT_REVERSED',
          summary: `Payment of ₹${decimalToNumber(payment.amount).toFixed(2)} reversed: ${input.reason.trim()}`,
          details: {
            paymentId: payment.id,
            adjustmentId: adjustment.id,
            amount: decimalToNumber(payment.amount),
            reason: input.reason.trim(),
            newBalance: paiseToNumber(updated.balancePaise),
          },
          changedById: userId,
        },
      });

      return {
        adjustment: {
          id: adjustment.id,
          paymentId: adjustment.paymentId,
          type: adjustment.type,
          effect: adjustment.effect,
          amount: decimalToNumber(adjustment.amount),
          reason: adjustment.reason,
          adjustedAt: adjustment.adjustedAt,
        },
        order: {
          id: updated.order.id,
          orderNumber: payment.order.orderNumber,
          totalAmount: paiseToNumber(updated.totalPaise),
          paidAmount: paiseToNumber(updated.netPaidPaise),
          balanceAmount: paiseToNumber(updated.balancePaise),
          paymentStatus: updated.paymentStatus,
        },
      };
    });
  },

  async createAdjustment(shopId: string, userId: string, input: CreateAdjustmentInput) {
    const amountPaise = toPaise(input.amount);
    if (amountPaise <= 0) {
      throw ApiError.badRequest('Adjustment amount must be greater than zero');
    }

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: input.orderId, shopId },
        select: { id: true, orderNumber: true },
      });
      if (!order) {
        throw ApiError.notFound('Order not found');
      }

      const current = await recalculateOrderFinancials(tx, order.id);
      if (
        input.effect === AdjustmentEffect.DECREASE_COLLECTED &&
        amountPaise > current.netPaidPaise
      ) {
        throw ApiError.badRequest(
          `Cannot refund/reduce more than net paid amount of ₹${paiseToNumber(current.netPaidPaise).toFixed(2)}`,
          'REFUND_EXCEEDS_PAID',
        );
      }

      const adjustment = await tx.paymentAdjustment.create({
        data: {
          shopId,
          orderId: order.id,
          type: input.type,
          effect: input.effect,
          amount: fromPaise(amountPaise),
          reason: input.reason.trim(),
          referenceId: input.referenceId?.trim() || null,
          adjustedAt: parseDate(input.adjustedAt),
          recordedById: userId,
        },
      });

      const updated = await recalculateOrderFinancials(tx, order.id);

      await tx.orderAuditLog.create({
        data: {
          orderId: order.id,
          action: input.type === AdjustmentType.REFUND ? 'PAYMENT_REFUNDED' : 'PAYMENT_ADJUSTED',
          summary: `${input.type} of ₹${paiseToNumber(amountPaise).toFixed(2)} (${input.effect}): ${input.reason.trim()}`,
          details: {
            adjustmentId: adjustment.id,
            type: input.type,
            effect: input.effect,
            amount: paiseToNumber(amountPaise),
            reason: input.reason.trim(),
            newBalance: paiseToNumber(updated.balancePaise),
          },
          changedById: userId,
        },
      });

      return {
        adjustment: {
          id: adjustment.id,
          orderId: adjustment.orderId,
          type: adjustment.type,
          effect: adjustment.effect,
          amount: decimalToNumber(adjustment.amount),
          reason: adjustment.reason,
          adjustedAt: adjustment.adjustedAt,
        },
        order: {
          id: updated.order.id,
          orderNumber: order.orderNumber,
          totalAmount: paiseToNumber(updated.totalPaise),
          paidAmount: paiseToNumber(updated.netPaidPaise),
          balanceAmount: paiseToNumber(updated.balancePaise),
          paymentStatus: updated.paymentStatus,
        },
      };
    });
  },
};
