export type UserRole = 'SHOP_OWNER' | 'OWNER' | 'STAFF';
export type Language = 'EN' | 'MR';
export type GarmentType = 'BLOUSE' | 'KURTI' | 'SUIT' | 'CUSTOM';
export type MeasurementUnit = 'INCH' | 'CM';
export type OrderStatus = 'PENDING' | 'IN_PROGRESS' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED_ADJUSTED';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';
export type PaymentRecordStatus = 'RECORDED' | 'REVERSED';
export type AdjustmentType = 'REVERSAL' | 'REFUND' | 'ADJUSTMENT';
export type AdjustmentEffect = 'DECREASE_COLLECTED' | 'INCREASE_COLLECTED';
export type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface Shop {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  currency: string;
  defaultLanguage: Language;
}

export interface User {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  language: Language;
}

export interface AuthSession {
  token: string;
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: User;
  shop: Shop;
}

export interface CustomerListItem {
  id: string;
  name: string;
  phone: string;
  altPhone: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  measurementCount: number;
  totalOrders: number;
  activeOrders: number;
  totalOrderValue: number;
  totalPaid: number;
  outstandingBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementRecord {
  id: string;
  customerId: string;
  garmentType: GarmentType;
  customGarmentName: string | null;
  label: string | null;
  unit: MeasurementUnit;
  values: Record<string, number | string>;
  notes: string | null;
  measuredAt: string;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; name: string; phone: string };
}

export interface ServiceItem {
  id: string;
  code: string | null;
  name: string;
  nameMr: string | null;
  category: string;
  defaultPrice: number;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderSummaryItem {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: { id: string; name: string; phone: string };
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  deliveredAt: string | null;
  cancelledAt: string | null;
  isOverdue: boolean;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  notes: string | null;
  itemCount: number;
  totalQuantity: number;
  itemsSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetailItem {
  id: string;
  serviceId: string | null;
  serviceNameSnapshot: string;
  serviceNameMr: string | null;
  description: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  notes: string | null;
  measurementId: string | null;
  measurementSnapshot: {
    garmentType: GarmentType;
    customGarmentName?: string | null;
    label?: string | null;
    unit: MeasurementUnit;
    values: Record<string, number | string>;
    notes?: string | null;
    measuredAt?: string;
  } | null;
  sortOrder: number;
}

export interface PaymentItem {
  id: string;
  orderId: string;
  orderNumber?: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentRecordStatus;
  paidAt: string;
  referenceId: string | null;
  notes: string | null;
  recordedBy?: { id: string; name: string };
  customer?: { id: string; name: string; phone?: string };
  reversal?: {
    id: string;
    type: AdjustmentType;
    effect?: AdjustmentEffect;
    amount: number;
    reason: string;
    adjustedAt: string;
  } | null;
}

export interface PaymentAdjustmentItem {
  id: string;
  paymentId: string | null;
  type: AdjustmentType;
  effect: AdjustmentEffect;
  amount: number;
  reason: string;
  referenceId: string | null;
  adjustedAt: string;
  recordedBy: { id: string; name: string };
}

export interface OrderStatusHistoryItem {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  reason: string | null;
  changedAt: string;
  changedBy: { id: string; name: string };
}

export interface OrderAuditLogItem {
  id: string;
  action: string;
  summary: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  changedBy: { id: string; name: string };
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    altPhone: string | null;
    address: string | null;
  };
  status: OrderStatus;
  allowedNextStatuses: OrderStatus[];
  paymentStatus: PaymentStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  deliveredAt: string | null;
  cancelledAt: string | null;
  isOverdue: boolean;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderDetailItem[];
  payments: PaymentItem[];
  adjustments: PaymentAdjustmentItem[];
  statusHistory: OrderStatusHistoryItem[];
  auditLogs: OrderAuditLogItem[];
}

export interface CustomerDetail {
  id: string;
  name: string;
  phone: string;
  altPhone: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  summary: {
    totalOrders: number;
    activeOrders: number;
    totalOrderValue: number;
    totalPaid: number;
    outstandingBalance: number;
  };
  orders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    orderDate: string;
    expectedDeliveryDate: string;
    deliveredAt: string | null;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    itemCount: number;
    items: Array<{
      id: string;
      serviceNameSnapshot: string;
      quantity: number;
      unitPrice: number;
      subtotal: number;
    }>;
  }>;
  payments: PaymentItem[];
  measurements: MeasurementRecord[];
}

export interface DashboardData {
  todayCollections: number;
  monthlyCollections: number;
  totalOutstandingBalance: number;
  activeOrders: number;
  readyToDeliverOrders: number;
  overdueOrders: number;
  totalCustomers: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customer: { id: string; name: string; phone: string };
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    expectedDeliveryDate: string;
    totalAmount: number;
    balanceAmount: number;
    itemsSummary: string;
  }>;
  recentPayments: Array<{
    id: string;
    orderId: string;
    orderNumber: string;
    customer: { id: string; name: string };
    amount: number;
    method: PaymentMethod;
    status: PaymentRecordStatus;
    paidAt: string;
  }>;
}

export interface ReportData {
  period: AnalyticsPeriod;
  range: { start: string; end: string };
  collectionsSummary: {
    daily: number;
    weekly: number;
    monthly: number;
    yearly: number;
  };
  metrics: {
    totalOrderValue: number;
    totalCollected: number;
    grossCollected: number;
    adjustmentsTotal: number;
    outstandingBalance: number;
    deliveredOrderValue: number;
    deliveredOrderCount: number;
    orderCount: number;
    paymentCount: number;
    averageOrderValue: number;
  };
  collectionsByMethod: Record<PaymentMethod, number>;
  comparison: {
    previousRange: { start: string; end: string };
    previousOrderValue: number;
    orderValueChangePct: number | null;
    previousCollected: number;
    collectedChangePct: number | null;
    previousOrderCount: number;
    orderCountChangePct: number | null;
  };
  serviceWiseRevenue: Array<{
    serviceId: string | null;
    serviceName: string;
    quantity: number;
    orderCount: number;
    revenue: number;
  }>;
  popularServices: Array<{
    serviceId: string | null;
    serviceName: string;
    quantity: number;
    orderCount: number;
    revenue: number;
  }>;
  customerPendingBalances: Array<{
    customerId: string;
    customerName: string;
    phone: string;
    pendingOrders: number;
    outstandingBalance: number;
  }>;
}
