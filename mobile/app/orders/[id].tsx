import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ordersApi } from '@/api/orders.api';
import { paymentsApi } from '@/api/payments.api';
import {
  AppButton,
  AppCard,
  AppInput,
  DividerRow,
  ErrorState,
  FilterChip,
  LoadingState,
  NoticeBanner,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { getOrderStatusTone, getPaymentStatusTone } from '@/components/ui/statusHelpers';
import { colors, radii, spacing, typography } from '@/theme';
import { extractErrorMessage, formatDate, formatDateTime, formatINR, formatPhone } from '@/utils/format';
import type { AdjustmentEffect, AdjustmentType, OrderDetail, OrderStatus } from '@/types';

export default function OrderDetailScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  // Reverse payment modal
  const [reversePaymentId, setReversePaymentId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);

  // Adjustment modal
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<Exclude<AdjustmentType, 'REVERSAL'>>('REFUND');
  const [adjEffect, setAdjEffect] = useState<AdjustmentEffect>('DECREASE_COLLECTED');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjBusy, setAdjBusy] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!id) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await ordersApi.getById(id);
        setOrder(res);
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

  const handleStatusChange = async (next: OrderStatus) => {
    if (!order) return;
    const execute = async () => {
      setStatusBusy(true);
      try {
        const updated = await ordersApi.updateStatus(order.id, { status: next });
        setOrder(updated);
      } catch (err) {
        Alert.alert(t('common.error'), extractErrorMessage(err, t('common.error')));
      } finally {
        setStatusBusy(false);
      }
    };

    if (next === 'CANCELLED') {
      Alert.alert(t('orders.cancelOrder'), `${order.orderNumber}`, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), style: 'destructive', onPress: () => void execute() },
      ]);
      return;
    }
    await execute();
  };

  const handleReverse = async () => {
    if (!reversePaymentId || reverseReason.trim().length < 3) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    setReverseBusy(true);
    try {
      await paymentsApi.reverse(reversePaymentId, { reason: reverseReason.trim() });
      setReversePaymentId(null);
      setReverseReason('');
      await load(true);
    } catch (err) {
      Alert.alert(t('common.error'), extractErrorMessage(err, t('common.error')));
    } finally {
      setReverseBusy(false);
    }
  };

  const handleAdjustment = async () => {
    if (!order) return;
    const amt = Number(adjAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert(t('common.error'), t('payments.invalidAmount'));
      return;
    }
    if (adjReason.trim().length < 3) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    setAdjBusy(true);
    try {
      await paymentsApi.createAdjustment({
        orderId: order.id,
        type: adjType,
        effect: adjEffect,
        amount: amt,
        reason: adjReason.trim(),
      });
      setAdjOpen(false);
      setAdjAmount('');
      setAdjReason('');
      await load(true);
    } catch (err) {
      Alert.alert(t('common.error'), extractErrorMessage(err, t('common.error')));
    } finally {
      setAdjBusy(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: order?.orderNumber || t('orders.title'),
          headerRight: () =>
            order && order.status !== 'CANCELLED' ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/orders/edit', params: { id: order.id } })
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

      {loading && !order ? (
        <LoadingState message={t('common.loading')} />
      ) : error && !order ? (
        <ErrorState
          message={error}
          retryLabel={t('common.retry')}
          onRetry={() => void load()}
        />
      ) : order ? (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
          }
        >
          {/* Customer & Status header */}
          <AppCard>
            <Pressable onPress={() => router.push(`/customers/${order.customer.id}`)}>
              <Text style={typography.screenTitle}>{order.customer.name}</Text>
              <Text style={typography.caption}>{formatPhone(order.customer.phone)}</Text>
            </Pressable>

            <View style={[styles.badgesRow, { marginTop: spacing.md }]}>
              <StatusBadge
                label={
                  order.isOverdue
                    ? `${t(`status.${order.status}`)} · ${t('status.OVERDUE')}`
                    : t(`status.${order.status}`)
                }
                tone={getOrderStatusTone(order.status, order.isOverdue)}
              />
              <StatusBadge
                label={t(`paymentStatus.${order.paymentStatus}`)}
                tone={getPaymentStatusTone(order.paymentStatus)}
              />
            </View>

            <View style={styles.datesRow}>
              <View>
                <Text style={typography.label}>{t('orders.orderDate')}</Text>
                <Text style={typography.body}>{formatDate(order.orderDate, lang)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={typography.label}>{t('orders.deliveryDate')}</Text>
                <Text
                  style={[
                    typography.bodyMedium,
                    order.isOverdue && { color: colors.danger },
                  ]}
                >
                  {formatDate(order.expectedDeliveryDate, lang)}
                </Text>
              </View>
            </View>

            {order.notes ? (
              <Text style={[typography.caption, { marginTop: spacing.md }]}>{order.notes}</Text>
            ) : null}
          </AppCard>

          {/* Status transitions */}
          {order.allowedNextStatuses.length > 0 ? (
            <AppCard style={{ marginTop: spacing.md }}>
              <Text style={[typography.label, { marginBottom: spacing.sm }]}>
                {t('orders.changeStatus')}
              </Text>
              <View style={styles.statusActions}>
                {order.allowedNextStatuses.map((next) => (
                  <AppButton
                    key={next}
                    label={t(`status.${next}`)}
                    variant={
                      next === 'CANCELLED'
                        ? 'danger'
                        : next === 'DELIVERED' || next === 'READY'
                          ? 'primary'
                          : 'outline'
                    }
                    disabled={statusBusy}
                    onPress={() => void handleStatusChange(next)}
                    style={{ minWidth: '47%', flex: 1 }}
                  />
                ))}
              </View>
            </AppCard>
          ) : null}

          {/* Financial summary */}
          <AppCard style={{ marginTop: spacing.md }}>
            <DividerRow
              label={t('orders.totalAmount')}
              value={formatINR(order.totalAmount)}
              bold
            />
            <DividerRow
              label={t('orders.amountPaid')}
              value={formatINR(order.paidAmount)}
              valueStyle={{ color: colors.success }}
            />
            <DividerRow
              label={
                order.balanceAmount < 0
                  ? t('orders.creditDue')
                  : t('orders.balanceDue')
              }
              value={formatINR(Math.abs(order.balanceAmount))}
              bold
              valueStyle={{
                color:
                  order.balanceAmount > 0
                    ? colors.danger
                    : order.balanceAmount < 0
                      ? colors.info
                      : colors.success,
              }}
            />

            <View style={styles.finActions}>
              {order.balanceAmount > 0 && order.status !== 'CANCELLED' ? (
                <AppButton
                  label={t('orders.recordPayment')}
                  icon="cash-plus"
                  onPress={() =>
                    router.push({
                      pathname: '/payments/new',
                      params: {
                        orderId: order.id,
                        orderNumber: order.orderNumber,
                        customerName: order.customer.name,
                        balance: String(order.balanceAmount),
                      },
                    })
                  }
                  style={{ flex: 1 }}
                />
              ) : null}
              <AppButton
                label={t('orders.addAdjustment')}
                variant="outline"
                onPress={() => setAdjOpen(true)}
                style={{ flex: order.balanceAmount > 0 ? 0.9 : 1 }}
              />
            </View>
          </AppCard>

          {/* Items */}
          <SectionHeader
            title={`${t('orders.orderItems')} (${order.items.length})`}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard style={{ padding: 0, overflow: 'hidden' }}>
            {order.items.map((item, idx) => (
              <View key={item.id} style={[styles.itemRow, idx > 0 && styles.rowBorder]}>
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text style={typography.bodyMedium}>
                    {lang === 'mr' && item.serviceNameMr
                      ? item.serviceNameMr
                      : item.serviceNameSnapshot}
                  </Text>
                  <Text style={typography.caption}>
                    {item.quantity} × {formatINR(item.unitPrice)}
                  </Text>
                  {item.notes ? (
                    <Text style={[typography.label, { marginTop: 2 }]}>{item.notes}</Text>
                  ) : null}
                  {item.measurementSnapshot ? (
                    <View style={styles.measurementTag}>
                      <Text style={typography.label}>
                        {t('orders.measurement')}:{' '}
                        {item.measurementSnapshot.garmentType === 'CUSTOM' &&
                        item.measurementSnapshot.customGarmentName
                          ? item.measurementSnapshot.customGarmentName
                          : t(`garment.${item.measurementSnapshot.garmentType}`)}
                        {item.measurementSnapshot.label
                          ? ` — ${item.measurementSnapshot.label}`
                          : ''}
                        {' '}
                        ({Object.entries(item.measurementSnapshot.values)
                          .slice(0, 4)
                          .map(([k, v]) => `${t(`measurementFields.${k}`, { defaultValue: k })} ${v}`)
                          .join(', ')})
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[typography.bodyMedium, typography.money]}>
                  {formatINR(item.subtotal)}
                </Text>
              </View>
            ))}
          </AppCard>

          {/* Payment History */}
          <SectionHeader
            title={t('orders.paymentHistory')}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard style={{ padding: order.payments.length > 0 ? 0 : spacing.lg }}>
            {order.payments.length === 0 ? (
              <Text style={[typography.caption, { textAlign: 'center' }]}>
                {t('customers.noPayments')}
              </Text>
            ) : (
              order.payments.map((p, idx) => (
                <View key={p.id} style={[styles.itemRow, idx > 0 && styles.rowBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={typography.bodyMedium}>
                      {t(`paymentMethod.${p.method}`)}
                      {p.referenceId ? ` · ${p.referenceId}` : ''}
                    </Text>
                    <Text style={typography.caption}>
                      {formatDateTime(p.paidAt, lang)}
                    </Text>
                    {p.notes ? <Text style={typography.label}>{p.notes}</Text> : null}
                    {p.reversal ? (
                      <Text style={[typography.label, { color: colors.danger, marginTop: 2 }]}>
                        {t('payments.reversedLabel')}: {p.reversal.reason}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        typography.bodyMedium,
                        typography.money,
                        p.status === 'REVERSED'
                          ? { color: colors.textMuted, textDecorationLine: 'line-through' }
                          : { color: colors.success },
                      ]}
                    >
                      {formatINR(p.amount)}
                    </Text>
                    {p.status === 'RECORDED' ? (
                      <Pressable
                        onPress={() => {
                          setReversePaymentId(p.id);
                          setReverseReason('');
                        }}
                        hitSlop={8}
                        style={{ marginTop: 4 }}
                      >
                        <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '500' }}>
                          {t('payments.reverseButton')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </AppCard>

          {/* Adjustments & Reversals */}
          {order.adjustments.length > 0 ? (
            <>
              <SectionHeader
                title={t('orders.adjustments')}
                style={{ marginTop: spacing.xl }}
              />
              <AppCard style={{ padding: 0, overflow: 'hidden' }}>
                {order.adjustments.map((adj, idx) => (
                  <View key={adj.id} style={[styles.itemRow, idx > 0 && styles.rowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={typography.bodyMedium}>{t(`adjustmentType.${adj.type}`)}</Text>
                      <Text style={typography.caption}>{adj.reason}</Text>
                      <Text style={typography.label}>
                        {formatDateTime(adj.adjustedAt, lang)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        typography.bodyMedium,
                        typography.money,
                        {
                          color:
                            adj.effect === 'DECREASE_COLLECTED'
                              ? colors.danger
                              : colors.success,
                        },
                      ]}
                    >
                      {adj.effect === 'DECREASE_COLLECTED' ? '-' : '+'}
                      {formatINR(adj.amount)}
                    </Text>
                  </View>
                ))}
              </AppCard>
            </>
          ) : null}

          {/* Status History */}
          <SectionHeader
            title={t('orders.statusHistory')}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard style={{ padding: 0, overflow: 'hidden' }}>
            {order.statusHistory.map((h, idx) => (
              <View key={h.id} style={[styles.itemRow, idx > 0 && styles.rowBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>
                    {h.fromStatus ? `${t(`status.${h.fromStatus}`)} → ` : ''}
                    {t(`status.${h.toStatus}`)}
                  </Text>
                  {h.reason ? <Text style={typography.caption}>{h.reason}</Text> : null}
                </View>
                <Text style={typography.label}>{formatDateTime(h.changedAt, lang)}</Text>
              </View>
            ))}
          </AppCard>
        </ScrollView>
      ) : null}

      {/* Reverse Payment Modal */}
      <Modal
        visible={Boolean(reversePaymentId)}
        transparent
        animationType="fade"
        onRequestClose={() => setReversePaymentId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[typography.cardTitle, { marginBottom: spacing.sm }]}>
              {t('payments.reverseTitle')}
            </Text>
            <NoticeBanner
              text={t('payments.reverseConfirm')}
              tone="warning"
              style={{ marginBottom: spacing.md }}
            />
            <AppInput
              label={t('payments.reverseReason')}
              value={reverseReason}
              onChangeText={setReverseReason}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <AppButton
                label={t('common.cancel')}
                variant="outline"
                onPress={() => setReversePaymentId(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                label={t('payments.reverseButton')}
                variant="danger"
                loading={reverseBusy}
                onPress={() => void handleReverse()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Refund / Adjustment Modal */}
      <Modal
        visible={adjOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAdjOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[typography.cardTitle, { marginBottom: spacing.md }]}>
              {t('payments.adjustmentTitle')}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
              <FilterChip
                label={t('payments.refund')}
                selected={adjType === 'REFUND'}
                onPress={() => {
                  setAdjType('REFUND');
                  setAdjEffect('DECREASE_COLLECTED');
                }}
              />
              <FilterChip
                label={t('payments.adjustment')}
                selected={adjType === 'ADJUSTMENT'}
                onPress={() => setAdjType('ADJUSTMENT')}
              />
            </View>
            {adjType === 'ADJUSTMENT' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
                <FilterChip
                  label={t('payments.decreaseCollected')}
                  selected={adjEffect === 'DECREASE_COLLECTED'}
                  onPress={() => setAdjEffect('DECREASE_COLLECTED')}
                />
                <FilterChip
                  label={t('payments.increaseCollected')}
                  selected={adjEffect === 'INCREASE_COLLECTED'}
                  onPress={() => setAdjEffect('INCREASE_COLLECTED')}
                />
              </View>
            ) : null}
            <AppInput
              label={t('payments.amount')}
              value={adjAmount}
              onChangeText={setAdjAmount}
              keyboardType="decimal-pad"
            />
            <AppInput
              label={t('payments.adjustmentReason')}
              value={adjReason}
              onChangeText={setAdjReason}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <AppButton
                label={t('common.cancel')}
                variant="outline"
                onPress={() => setAdjOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                label={t('payments.saveAdjustment')}
                loading={adjBusy}
                onPress={() => void handleAdjustment()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  badgesRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    flexWrap: 'wrap',
  },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  finActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  measurementTag: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
});
