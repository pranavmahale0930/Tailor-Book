import { Router, type Request, type Response } from 'express';
import { authenticate, requireAuth } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { prisma } from '../../config/prisma';
import { decimalToNumber } from '../../utils/money';

function escapeCsv(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(escapeCsv).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(','));
  }
  return lines.join('\n');
}

const router = Router();
router.use(authenticate);

router.get(
  '/orders.csv',
  asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const orders = await prisma.order.findMany({
      where: { shopId: auth.shopId },
      include: {
        customer: { select: { name: true, phone: true } },
        items: { select: { serviceNameSnapshot: true, quantity: true } },
      },
      orderBy: { orderDate: 'desc' },
    });

    const csv = toCsv(
      [
        'Order Number',
        'Customer Name',
        'Phone',
        'Status',
        'Payment Status',
        'Order Date',
        'Expected Delivery',
        'Items',
        'Total (INR)',
        'Paid (INR)',
        'Balance (INR)',
      ],
      orders.map((o) => [
        o.orderNumber,
        o.customer.name,
        o.customer.phone,
        o.status,
        o.paymentStatus,
        o.orderDate.toISOString().split('T')[0],
        o.expectedDeliveryDate.toISOString().split('T')[0],
        o.items.map((i) => `${i.quantity}x ${i.serviceNameSnapshot}`).join('; '),
        decimalToNumber(o.totalAmount).toFixed(2),
        decimalToNumber(o.paidAmount).toFixed(2),
        decimalToNumber(o.balanceAmount).toFixed(2),
      ]),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tailorbook-orders.csv"');
    res.send(csv);
  }),
);

router.get(
  '/payments.csv',
  asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const payments = await prisma.payment.findMany({
      where: { shopId: auth.shopId },
      include: {
        customer: { select: { name: true, phone: true } },
        order: { select: { orderNumber: true } },
        reversal: { select: { reason: true, adjustedAt: true } },
      },
      orderBy: { paidAt: 'desc' },
    });

    const csv = toCsv(
      [
        'Payment ID',
        'Order Number',
        'Customer Name',
        'Phone',
        'Date',
        'Method',
        'Status',
        'Amount (INR)',
        'Reference ID',
        'Notes',
        'Reversal Reason',
      ],
      payments.map((p) => [
        p.id,
        p.order.orderNumber,
        p.customer.name,
        p.customer.phone,
        p.paidAt.toISOString(),
        p.method,
        p.status,
        decimalToNumber(p.amount).toFixed(2),
        p.referenceId ?? '',
        p.notes ?? '',
        p.reversal?.reason ?? '',
      ]),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tailorbook-payments.csv"');
    res.send(csv);
  }),
);

router.get(
  '/customers.csv',
  asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const customers = await prisma.customer.findMany({
      where: { shopId: auth.shopId },
      include: {
        orders: {
          select: { status: true, totalAmount: true, paidAmount: true, balanceAmount: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const csv = toCsv(
      [
        'Customer Name',
        'Phone',
        'Alternate Phone',
        'Address',
        'Orders',
        'Total Order Value (INR)',
        'Total Paid (INR)',
        'Outstanding (INR)',
      ],
      customers.map((c) => {
        const nonCancelled = c.orders.filter((o) => o.status !== 'CANCELLED');
        const totalValue = nonCancelled.reduce((s, o) => s + decimalToNumber(o.totalAmount), 0);
        const totalPaid = c.orders.reduce((s, o) => s + decimalToNumber(o.paidAmount), 0);
        const outstanding = nonCancelled.reduce(
          (s, o) => s + Math.max(0, decimalToNumber(o.balanceAmount)),
          0,
        );
        return [
          c.name,
          c.phone,
          c.altPhone ?? '',
          c.address ?? '',
          c.orders.length,
          totalValue.toFixed(2),
          totalPaid.toFixed(2),
          outstanding.toFixed(2),
        ];
      }),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tailorbook-customers.csv"');
    res.send(csv);
  }),
);

export const exportsRouter = router;
