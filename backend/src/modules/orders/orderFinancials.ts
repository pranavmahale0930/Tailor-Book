import { AdjustmentEffect, type Prisma } from '@prisma/client';
import { computePaymentStatus, fromPaise, toPaise } from '../../utils/money';

/**
 * Recomputes an order's authoritative paidAmount, balanceAmount, and paymentStatus
 * from its immutable Payment and PaymentAdjustment ledger rows.
 * Must be executed inside a Prisma transaction (`tx`).
 */
export async function recalculateOrderFinancials(
  tx: Prisma.TransactionClient,
  orderId: string,
  totalPaiseOverride?: number,
) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { totalAmount: true },
  });

  const totalPaise =
    totalPaiseOverride !== undefined ? totalPaiseOverride : toPaise(order.totalAmount);

  const [payments, adjustments] = await Promise.all([
    tx.payment.findMany({
      where: { orderId },
      select: { amount: true },
    }),
    tx.paymentAdjustment.findMany({
      where: { orderId },
      select: { type: true, effect: true, amount: true },
    }),
  ]);

  let totalPaymentsPaise = 0;
  for (const p of payments) {
    totalPaymentsPaise += toPaise(p.amount);
  }

  let adjustmentsDeltaPaise = 0;
  let hasRefundOrReversal = false;
  for (const adj of adjustments) {
    const amt = toPaise(adj.amount);
    if (adj.effect === AdjustmentEffect.DECREASE_COLLECTED) {
      adjustmentsDeltaPaise -= amt;
      hasRefundOrReversal = true;
    } else {
      adjustmentsDeltaPaise += amt;
    }
  }

  const netPaidPaise = Math.max(0, totalPaymentsPaise + adjustmentsDeltaPaise);
  const balancePaise = totalPaise - netPaidPaise;
  const paymentStatus = computePaymentStatus(totalPaise, netPaidPaise, hasRefundOrReversal);

  const updated = await tx.order.update({
    where: { id: orderId },
    data: {
      totalAmount: fromPaise(totalPaise),
      paidAmount: fromPaise(netPaidPaise),
      balanceAmount: fromPaise(balancePaise),
      paymentStatus,
    },
  });

  return {
    order: updated,
    totalPaise,
    netPaidPaise,
    balancePaise,
    paymentStatus,
  };
}
