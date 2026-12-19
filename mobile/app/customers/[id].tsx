import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { customersApi } from '@/api/customers.api';
import {
  AppButton,
  AppCard,
  ErrorState,
  FilterChip,
  LoadingState,
  StatusBadge,
} from '@/components/ui';
import { getOrderStatusTone, getPaymentStatusTone } from '@/components/ui/statusHelpers';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage, formatDate, formatINR, formatPhone } from '@/utils/format';
import type { CustomerDetail } from '@/types';

type DetailTab = 'orders' | 'measurements' | 'payments';

export default function CustomerDetailScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tab, setTab] = useState<DetailTab>('orders');
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!id) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await customersApi.getById(id);
        setCustomer(res);
      } catch (err) {
        setError(extractErrorMessage(err, t('common.error')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: customer?.name || t('customers.title'),
          headerRight: () =>
            customer ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/customers/edit', params: { id: customer.id } })
                }
                hitSlop={10}
              >
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 15 }}>
                  {t('common.edit')}
                </Text>
              </Pressable>
            ) : null,
        }}
      />

      {loading && !customer ? (
        <LoadingState message={t('common.loading')} />
      ) : error && !customer ? (
        <ErrorState
          message={error}
          retryLabel={t('common.retry')}
          onRetry={() => void load()}
        />
      ) : customer ? (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
          }
        >
          {/* Profile header */}
          <AppCard>
            <Text style={typography.screenTitle}>{customer.name}</Text>
            <Text style={[typography.body, { color: colors.textSecondary, marginTop: 2 }]}>
              {formatPhone(customer.phone)}
              {customer.altPhone ? ` · ${formatPhone(customer.altPhone)}` : ''}
            </Text>
            {customer.address ? (
              <Text style={[typography.caption, { marginTop: 6 }]}>{customer.address}</Text>
            ) : null}
            {customer.notes ? (
              <Text style={[typography.caption, { marginTop: 4, fontStyle: 'italic' }]}>
                {customer.notes}
              </Text>
            ) : null}

            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={typography.label}>{t('customers.totalOrderValue')}</Text>
                <Text style={[typography.bodyMedium, typography.money, { marginTop: 2 }]}>
                  {formatINR(customer.summary.totalOrderValue)}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={typography.label}>{t('customers.totalPaid')}</Text>
                <Text
                  style={[
                    typography.bodyMedium,
                    typography.money,
                    { color: colors.success, marginTop: 2 },
                  ]}
                >
                  {formatINR(customer.summary.totalPaid)}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={typography.label}>{t('customers.outstanding')}</Text>
                <Text
                  style={[
                    typography.bodyMedium,
                    typography.money,
                    {
                      color:
                        customer.summary.outstandingBalance > 0
                          ? colors.danger
                          : colors.textPrimary,
                      marginTop: 2,
                    },
                  ]}
                >
                  {formatINR(customer.summary.outstandingBalance)}
                </Text>
              </View>
            </View>
          </AppCard>

          {/* Quick actions */}
          <View style={styles.actionsRow}>
            <AppButton
              label={t('orders.newOrder')}
              icon="plus"
              onPress={() =>
                router.push({
                  pathname: '/orders/new',
                  params: { customerId: customer.id, customerName: customer.name },
                })
              }
              style={{ flex: 1 }}
            />
            <AppButton
              label={t('customers.addMeasurement')}
              icon="tape-measure"
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/measurements/new',
                  params: { customerId: customer.id, customerName: customer.name },
                })
              }
              style={{ flex: 1 }}
            />
          </View>

          {/* Sub-navigation tabs */}
          <View style={styles.tabRow}>
            <FilterChip
              label={`${t('customers.orders')} (${customer.orders.length})`}
              selected={tab === 'orders'}
              onPress={() => setTab('orders')}
            />
            <FilterChip
              label={`${t('customers.measurements')} (${customer.measurements.length})`}
              selected={tab === 'measurements'}
              onPress={() => setTab('measurements')}
            />
            <FilterChip
              label={`${t('customers.payments')} (${customer.payments.length})`}
              selected={tab === 'payments'}
              onPress={() => setTab('payments')}
            />
          </View>

          {tab === 'orders' ? (
            customer.orders.length === 0 ? (
              <AppCard>
                <Text style={[typography.caption, { textAlign: 'center' }]}>
                  {t('customers.noOrders')}
                </Text>
              </AppCard>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {customer.orders.map((order) => (
                  <AppCard
                    key={order.id}
                    style={{ padding: spacing.md + 2 }}
                    onPress={() => router.push(`/orders/${order.id}`)}
                  >
                    <View style={styles.rowBetween}>
                      <View>
                        <Text style={typography.bodyMedium}>{order.orderNumber}</Text>
                        <Text style={typography.caption}>
                          {formatDate(order.orderDate, lang)} · {t('orders.dueBy')}{' '}
                          {formatDate(order.expectedDeliveryDate, lang)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[typography.bodyMedium, typography.money]}>
                          {formatINR(order.totalAmount)}
                        </Text>
                        {order.balanceAmount > 0 ? (
                          <Text style={[typography.label, typography.money, { color: colors.danger }]}>
                            {t('orders.balanceDue')}: {formatINR(order.balanceAmount)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <Text style={[typography.caption, { marginTop: 6 }]} numberOfLines={1}>
                      {order.items.map((i) => `${i.quantity}× ${i.serviceNameSnapshot}`).join(', ')}
                    </Text>
                    <View style={[styles.badgesRow, { marginTop: spacing.sm }]}>
                      <StatusBadge
                        label={t(`status.${order.status}`)}
                        tone={getOrderStatusTone(order.status)}
                      />
                      <StatusBadge
                        label={t(`paymentStatus.${order.paymentStatus}`)}
                        tone={getPaymentStatusTone(order.paymentStatus)}
                      />
                    </View>
                  </AppCard>
                ))}
              </View>
            )
          ) : null}

          {tab === 'measurements' ? (
            customer.measurements.length === 0 ? (
              <AppCard>
                <Text style={[typography.caption, { textAlign: 'center' }]}>
                  {t('customers.noMeasurements')}
                </Text>
              </AppCard>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {customer.measurements.map((m) => {
                  const title =
                    m.garmentType === 'CUSTOM' && m.customGarmentName
                      ? m.customGarmentName
                      : t(`garment.${m.garmentType}`);
                  return (
                    <AppCard key={m.id} style={{ padding: spacing.md + 2 }}>
                      <View style={styles.rowBetween}>
                        <Text style={typography.bodyMedium}>
                          {title}
                          {m.label ? ` — ${m.label}` : ''}
                        </Text>
                        <Text style={typography.label}>
                          {t(`unit.${m.unit}`)} · {formatDate(m.measuredAt, lang)}
                        </Text>
                      </View>
                      <View style={styles.measurementGrid}>
                        {Object.entries(m.values).map(([key, val]) => (
                          <View key={key} style={styles.measureChip}>
                            <Text style={typography.label}>
                              {t(`measurementFields.${key}`, { defaultValue: key })}
                            </Text>
                            <Text style={[typography.bodyMedium, typography.money]}>
                              {String(val)}
                            </Text>
                          </View>
                        ))}
                      </View>
                      {m.notes ? (
                        <Text style={[typography.caption, { marginTop: spacing.sm }]}>
                          {m.notes}
                        </Text>
                      ) : null}
                    </AppCard>
                  );
                })}
              </View>
            )
          ) : null}

          {tab === 'payments' ? (
            customer.payments.length === 0 ? (
              <AppCard>
                <Text style={[typography.caption, { textAlign: 'center' }]}>
                  {t('customers.noPayments')}
                </Text>
              </AppCard>
            ) : (
              <AppCard style={{ padding: 0, overflow: 'hidden' }}>
                {customer.payments.map((payment, idx) => (
                  <Pressable
                    key={payment.id}
                    onPress={() => router.push(`/orders/${payment.orderId}`)}
                    style={[styles.payRow, idx > 0 && styles.payRowBorder]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={typography.bodyMedium}>
                        {payment.orderNumber} · {t(`paymentMethod.${payment.method}`)}
                      </Text>
                      <Text style={typography.caption}>
                        {formatDate(payment.paidAt, lang)}
                        {payment.referenceId ? ` · ${payment.referenceId}` : ''}
                      </Text>
                      {payment.reversal ? (
                        <Text style={[typography.label, { color: colors.danger, marginTop: 2 }]}>
                          {t('payments.reversedLabel')}: {payment.reversal.reason}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        typography.bodyMedium,
                        typography.money,
                        payment.status === 'REVERSED'
                          ? { color: colors.textMuted, textDecorationLine: 'line-through' }
                          : { color: colors.success },
                      ]}
                    >
                      {formatINR(payment.amount)}
                    </Text>
                  </Pressable>
                ))}
              </AppCard>
            )
          ) : null}
        </ScrollView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  summaryRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  summaryItem: {
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginTop: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginVertical: spacing.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    flexWrap: 'wrap',
  },
  measurementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  measureChip: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 8,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    minWidth: '29%',
  },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  payRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
