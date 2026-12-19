import { AdjustmentEffect, OrderStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { decimalToNumber, paiseToNumber, toPaise } from '../../utils/money';

export type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year' | 'custom';

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

function endOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(23, 59, 59, 999);
  return out;
}

function getPeriodBounds(
  period: AnalyticsPeriod,
  customFrom?: string,
  customTo?: string,
): { start: Date; end: Date; prevStart: Date; prevEnd: Date } {
  const now = new Date();
  let start: Date;
  let end: Date = endOfDay(now);

  if (period === 'today') {
    start = startOfDay(now);
    const prev = new Date(start);
    prev.setDate(prev.getDate() - 1);
    return { start, end, prevStart: startOfDay(prev), prevEnd: endOfDay(prev) };
  }

  if (period === 'week') {
    start = startOfDay(now);
    const day = start.getDay(); // 0=Sun
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
    const prevStart = new Date(start);
    prevStart.setDate(prevStart.getDate() - 7);
    const prevEnd = new Date(start);
    prevEnd.setMilliseconds(prevEnd.getMilliseconds() - 1);
    return { start, end, prevStart, prevEnd };
  }

  if (period === 'month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { start, end, prevStart, prevEnd };
  }

  if (period === 'year') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    const prevStart = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
    const prevEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
    return { start, end, prevStart, prevEnd };
  }

  const parsedStart = customFrom ? startOfDay(new Date(customFrom)) : startOfDay(now);
  const parsedEnd = customTo ? endOfDay(new Date(customTo)) : endOfDay(now);
  const durationMs = Math.max(24 * 60 * 60 * 1000, parsedEnd.getTime() - parsedStart.getTime());
  const prevEnd = new Date(parsedStart.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  return { start: parsedStart, end: parsedEnd, prevStart, prevEnd };
}

async function computeNetCollectedPaise(shopId: string, start: Date, end: Date) {
  const [payments, adjustments] = await Promise.all([
    prisma.payment.findMany({
      where: { shopId, paidAt: { gte: start, lte: end } },
      select: { amount: true, method: true },
    }),
    prisma.paymentAdjustment.findMany({
      where: { shopId, adjustedAt: { gte: start, lte: end } },
      select: { amount: true, effect: true },
    }),
  ]);

  let grossPaymentsPaise = 0;
  const byMethodPaise: Record<string, number> = {
    CASH: 0,
    UPI: 0,
    BANK_TRANSFER: 0,
    OTHER: 0,
  };
  for (const p of payments) {
    const amt = toPaise(p.amount);
    grossPaymentsPaise += amt;
    byMethodPaise[p.method] = (byMethodPaise[p.method] ?? 0) + amt;
  }

  let adjustmentsDeltaPaise = 0;
  for (const adj of adjustments) {
    const amt = toPaise(adj.amount);
    if (adj.effect === AdjustmentEffect.DECREASE_COLLECTED) {
      adjustmentsDeltaPaise -= amt;
    } else {
      adjustmentsDeltaPaise += amt;
    }
  }

  return {
    grossPaymentsPaise,
    adjustmentsDeltaPaise,
    netCollectedPaise: grossPaymentsPaise + adjustmentsDeltaPaise,
    paymentCount: payments.length,
    byMethod: Object.fromEntries(
      Object.entries(byMethodPaise).map(([k, v]) => [k, paiseToNumber(v)]),
    ),
  };
}

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
}

export const analyticsService = {
  async getDashboard(shopId: string) {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [
      todayCollected,
      monthCollected,
      allNonCancelledOrders,
      totalCustomers,
      recentOrders,
      recentPayments,
    ] = await Promise.all([
      computeNetCollectedPaise(shopId, todayStart, todayEnd),
      computeNetCollectedPaise(shopId, monthStart, monthEnd),
      prisma.order.findMany({
        where: {
          shopId,
          status: { not: OrderStatus.CANCELLED },
        },
        select: {
          status: true,
          expectedDeliveryDate: true,
          totalAmount: true,
          paidAmount: true,
          balanceAmount: true,
        },
      }),
      prisma.customer.count({ where: { shopId, isActive: true } }),
      prisma.order.findMany({
        where: { shopId },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          items: { select: { quantity: true, serviceNameSnapshot: true }, orderBy: { sortOrder: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.payment.findMany({
        where: { shopId },
        include: {
          customer: { select: { id: true, name: true } },
          order: { select: { id: true, orderNumber: true } },
        },
        orderBy: { paidAt: 'desc' },
        take: 5,
      }),
    ]);

    let totalOutstandingPaise = 0;
    let activeOrders = 0;
    let readyOrders = 0;
    let overdueOrders = 0;

    for (const order of allNonCancelledOrders) {
      const bal = toPaise(order.balanceAmount);
      if (bal > 0) totalOutstandingPaise += bal;

      if (order.status !== OrderStatus.DELIVERED) {
        activeOrders += 1;
        if (order.status === OrderStatus.READY) {
          readyOrders += 1;
        }
        if (order.expectedDeliveryDate.getTime() < todayStart.getTime()) {
          overdueOrders += 1;
        }
      }
    }

    return {
      todayCollections: paiseToNumber(todayCollected.netCollectedPaise),
      monthlyCollections: paiseToNumber(monthCollected.netCollectedPaise),
      totalOutstandingBalance: paiseToNumber(totalOutstandingPaise),
      activeOrders,
      readyToDeliverOrders: readyOrders,
      overdueOrders,
      totalCustomers,
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customer: o.customer,
        status: o.status,
        paymentStatus: o.paymentStatus,
        expectedDeliveryDate: o.expectedDeliveryDate,
        totalAmount: decimalToNumber(o.totalAmount),
        balanceAmount: decimalToNumber(o.balanceAmount),
        itemsSummary: o.items.map((i) => `${i.quantity}× ${i.serviceNameSnapshot}`).join(', '),
      })),
      recentPayments: recentPayments.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderNumber: p.order.orderNumber,
        customer: p.customer,
        amount: decimalToNumber(p.amount),
        method: p.method,
        status: p.status,
        paidAt: p.paidAt,
      })),
    };
  },

  async getReport(
    shopId: string,
    period: AnalyticsPeriod,
    customFrom?: string,
    customTo?: string,
  ) {
    const bounds = getPeriodBounds(period, customFrom, customTo);

    const [
      currentCollected,
      prevCollected,
      todayCollected,
      weekCollected,
      monthCollected,
      yearCollected,
      periodOrders,
      prevPeriodOrders,
      deliveredOrdersInPeriod,
      outstandingOrders,
    ] = await Promise.all([
      computeNetCollectedPaise(shopId, bounds.start, bounds.end),
      computeNetCollectedPaise(shopId, bounds.prevStart, bounds.prevEnd),
      computeNetCollectedPaise(shopId, getPeriodBounds('today').start, getPeriodBounds('today').end),
      computeNetCollectedPaise(shopId, getPeriodBounds('week').start, getPeriodBounds('week').end),
      computeNetCollectedPaise(shopId, getPeriodBounds('month').start, getPeriodBounds('month').end),
      computeNetCollectedPaise(shopId, getPeriodBounds('year').start, getPeriodBounds('year').end),
      prisma.order.findMany({
        where: {
          shopId,
          status: { not: OrderStatus.CANCELLED },
          orderDate: { gte: bounds.start, lte: bounds.end },
        },
        include: {
          items: {
            select: {
              serviceId: true,
              serviceNameSnapshot: true,
              quantity: true,
              subtotal: true,
            },
          },
        },
      }),
      prisma.order.findMany({
        where: {
          shopId,
          status: { not: OrderStatus.CANCELLED },
          orderDate: { gte: bounds.prevStart, lte: bounds.prevEnd },
        },
        select: { totalAmount: true },
      }),
      prisma.order.findMany({
        where: {
          shopId,
          status: OrderStatus.DELIVERED,
          deliveredAt: { gte: bounds.start, lte: bounds.end },
        },
        select: { totalAmount: true },
      }),
      prisma.order.findMany({
        where: {
          shopId,
          status: { not: OrderStatus.CANCELLED },
          balanceAmount: { gt: 0 },
        },
        include: {
          customer: { select: { id: true, name: true, phone: true } },
        },
        orderBy: { balanceAmount: 'desc' },
      }),
    ]);

    let periodOrderValuePaise = 0;
    const serviceStats = new Map<
      string,
      { serviceId: string | null; serviceName: string; quantity: number; revenuePaise: number; orderCount: number }
    >();

    for (const order of periodOrders) {
      periodOrderValuePaise += toPaise(order.totalAmount);
      const seenInOrder = new Set<string>();
      for (const item of order.items) {
        const key = item.serviceId ?? item.serviceNameSnapshot.toLowerCase();
        const existing = serviceStats.get(key) ?? {
          serviceId: item.serviceId,
          serviceName: item.serviceNameSnapshot,
          quantity: 0,
          revenuePaise: 0,
          orderCount: 0,
        };
        existing.quantity += item.quantity;
        existing.revenuePaise += toPaise(item.subtotal);
        if (!seenInOrder.has(key)) {
          existing.orderCount += 1;
          seenInOrder.add(key);
        }
        serviceStats.set(key, existing);
      }
    }

    let prevOrderValuePaise = 0;
    for (const order of prevPeriodOrders) {
      prevOrderValuePaise += toPaise(order.totalAmount);
    }

    let deliveredOrderValuePaise = 0;
    for (const order of deliveredOrdersInPeriod) {
      deliveredOrderValuePaise += toPaise(order.totalAmount);
    }

    let totalShopOutstandingPaise = 0;
    const customerPendingMap = new Map<
      string,
      {
        customerId: string;
        customerName: string;
        phone: string;
        pendingOrders: number;
        outstandingPaise: number;
      }
    >();

    for (const order of outstandingOrders) {
      const bal = toPaise(order.balanceAmount);
      if (bal <= 0) continue;
      totalShopOutstandingPaise += bal;
      const existing = customerPendingMap.get(order.customerId) ?? {
        customerId: order.customerId,
        customerName: order.customer.name,
        phone: order.customer.phone,
        pendingOrders: 0,
        outstandingPaise: 0,
      };
      existing.pendingOrders += 1;
      existing.outstandingPaise += bal;
      customerPendingMap.set(order.customerId, existing);
    }

    const serviceBreakdown = Array.from(serviceStats.values())
      .map((s) => ({
        serviceId: s.serviceId,
        serviceName: s.serviceName,
        quantity: s.quantity,
        orderCount: s.orderCount,
        revenue: paiseToNumber(s.revenuePaise),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const popularServices = [...serviceBreakdown].sort((a, b) => b.quantity - a.quantity);

    const customerPendingBalances = Array.from(customerPendingMap.values())
      .map((c) => ({
        customerId: c.customerId,
        customerName: c.customerName,
        phone: c.phone,
        pendingOrders: c.pendingOrders,
        outstandingBalance: paiseToNumber(c.outstandingPaise),
      }))
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance);

    const totalOrderValue = paiseToNumber(periodOrderValuePaise);
    const totalCollected = paiseToNumber(currentCollected.netCollectedPaise);
    const prevTotalOrderValue = paiseToNumber(prevOrderValuePaise);
    const prevTotalCollected = paiseToNumber(prevCollected.netCollectedPaise);
    const orderCount = periodOrders.length;
    const avgOrderValue =
      orderCount > 0 ? paiseToNumber(Math.round(periodOrderValuePaise / orderCount)) : 0;

    return {
      period,
      range: {
        start: bounds.start.toISOString(),
        end: bounds.end.toISOString(),
      },
      collectionsSummary: {
        daily: paiseToNumber(todayCollected.netCollectedPaise),
        weekly: paiseToNumber(weekCollected.netCollectedPaise),
        monthly: paiseToNumber(monthCollected.netCollectedPaise),
        yearly: paiseToNumber(yearCollected.netCollectedPaise),
      },
      metrics: {
        totalOrderValue,
        totalCollected,
        grossCollected: paiseToNumber(currentCollected.grossPaymentsPaise),
        adjustmentsTotal: paiseToNumber(currentCollected.adjustmentsDeltaPaise),
        outstandingBalance: paiseToNumber(totalShopOutstandingPaise),
        deliveredOrderValue: paiseToNumber(deliveredOrderValuePaise),
        deliveredOrderCount: deliveredOrdersInPeriod.length,
        orderCount,
        paymentCount: currentCollected.paymentCount,
        averageOrderValue: avgOrderValue,
      },
      collectionsByMethod: currentCollected.byMethod,
      comparison: {
        previousRange: {
          start: bounds.prevStart.toISOString(),
          end: bounds.prevEnd.toISOString(),
        },
        previousOrderValue: prevTotalOrderValue,
        orderValueChangePct: percentChange(totalOrderValue, prevTotalOrderValue),
        previousCollected: prevTotalCollected,
        collectedChangePct: percentChange(totalCollected, prevTotalCollected),
        previousOrderCount: prevPeriodOrders.length,
        orderCountChangePct: percentChange(orderCount, prevPeriodOrders.length),
      },
      serviceWiseRevenue: serviceBreakdown,
      popularServices,
      customerPendingBalances,
    };
  },
};
