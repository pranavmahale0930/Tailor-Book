import type { BadgeTone } from './index';
import type { OrderStatus, PaymentStatus } from '@/types';

export function getOrderStatusTone(status: OrderStatus, isOverdue = false): BadgeTone {
  if (isOverdue && status !== 'DELIVERED' && status !== 'CANCELLED') {
    return 'danger';
  }
  switch (status) {
    case 'READY':
      return 'success';
    case 'DELIVERED':
      return 'info';
    case 'IN_PROGRESS':
      return 'warning';
    case 'CANCELLED':
      return 'danger';
    case 'PENDING':
    default:
      return 'neutral';
  }
}

export function getPaymentStatusTone(status: PaymentStatus): BadgeTone {
  switch (status) {
    case 'PAID':
      return 'success';
    case 'PARTIALLY_PAID':
      return 'warning';
    case 'UNPAID':
      return 'danger';
    case 'REFUNDED_ADJUSTED':
    default:
      return 'info';
  }
}
