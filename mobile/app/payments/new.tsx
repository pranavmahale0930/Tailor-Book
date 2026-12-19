import React, { useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ordersApi } from '@/api/orders.api';
import { paymentsApi } from '@/api/payments.api';
import { PAYMENT_METHODS } from '@/constants';
import {
  AppButton,
  AppCard,
  AppInput,
  EmptyState,
  FilterChip,
  LoadingState,
  NoticeBanner,
} from '@/components/ui';
import { colors, radii, spacing, typography } from '@/theme';
import {
  extractErrorMessage,
  formatINR,
  generateIdempotencyKey,
} from '@/utils/format';
import type { OrderSummaryItem, PaymentMethod } from '@/types';

export default function NewPaymentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    orderId?: string;
    orderNumber?: string;
    customerName?: string;
    balance?: string;
  }>();

  const [selectedOrder, setSelectedOrder] = useState<{
    id: string;
    orderNumber: string;
    customerName: string;
    balanceAmount: number;
  } | null>(
    params.orderId
      ? {
          id: params.orderId,
          orderNumber: params.orderNumber || '',
          customerName: params.customerName || '',
          balanceAmount: Number(params.balance) || 0,
        }
      : null,
  );

  const [amount, setAmount] = useState(params.balance ? String(params.balance) : '');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [referenceId, setReferenceId] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey] = useState(() => generateIdempotencyKey('pay'));

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<OrderSummaryItem[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    setLoadingOrders(true);
    ordersApi
      .list({ limit: 50 })
      .then((res) => {
        setPendingOrders(
          res.items.filter((o) => o.status !== 'CANCELLED' && o.balanceAmount > 0),
        );
      })
      .catch(() => setPendingOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [pickerOpen]);

  const handleRecord = async () => {
    setError(null);
    if (!selectedOrder) {
      setError(t('payments.selectOrder'));
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(t('payments.invalidAmount'));
      return;
    }
    if (amt > selectedOrder.balanceAmount) {
      setError(t('payments.exceedsBalance'));
      return;
    }

    setSaving(true);
    try {
      const result = await paymentsApi.create({
        orderId: selectedOrder.id,
        amount: amt,
        method,
        referenceId: referenceId.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey,
      });
      if (result.order?.id) {
        router.replace(`/orders/${result.order.id}`);
      } else {
        router.back();
      }
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('payments.title') }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard>
            {error ? (
              <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
            ) : null}

            <Text style={styles.fieldLabel}>{t('payments.selectOrder')}</Text>
            <Pressable
              onPress={() => setPickerOpen(true)}
              style={styles.selectorBox}
              disabled={Boolean(params.orderId)}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    typography.body,
                    !selectedOrder && { color: colors.textMuted },
                  ]}
                >
                  {selectedOrder
                    ? `${selectedOrder.orderNumber} — ${selectedOrder.customerName}`
                    : t('payments.selectOrder')}
                </Text>
                {selectedOrder ? (
                  <Text style={[typography.label, typography.money, { color: colors.danger }]}>
                    {t('payments.remainingBalance')}: {formatINR(selectedOrder.balanceAmount)}
                  </Text>
                ) : null}
              </View>
              {!params.orderId ? (
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={20}
                  color={colors.textSecondary}
                />
              ) : null}
            </Pressable>

            <AppInput
              label={t('payments.amount')}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0"
              containerStyle={{ marginTop: spacing.lg }}
            />

            <Text style={[styles.fieldLabel, { marginBottom: spacing.sm }]}>
              {t('payments.method')}
            </Text>
            <View style={styles.methodsWrap}>
              {PAYMENT_METHODS.map((m) => (
                <FilterChip
                  key={m}
                  label={t(`paymentMethod.${m}`)}
                  selected={method === m}
                  onPress={() => setMethod(m)}
                />
              ))}
            </View>

            <AppInput
              label={t('payments.referenceId')}
              value={referenceId}
              onChangeText={setReferenceId}
              placeholder={t('common.optional')}
              containerStyle={{ marginTop: spacing.lg }}
            />

            <AppInput
              label={t('payments.notes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('common.optional')}
              multiline
            />

            <AppButton
              label={t('payments.recordButton')}
              onPress={handleRecord}
              loading={saving}
              style={{ marginTop: spacing.sm }}
            />
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={typography.screenTitle}>{t('payments.selectOrder')}</Text>
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={10}>
              <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
            </Pressable>
          </View>
          {loadingOrders ? (
            <LoadingState />
          ) : (
            <FlatList
              data={pendingOrders}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
              ListEmptyComponent={<EmptyState title={t('payments.noPendingOrders')} />}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setSelectedOrder({
                      id: item.id,
                      orderNumber: item.orderNumber,
                      customerName: item.customer.name,
                      balanceAmount: item.balanceAmount,
                    });
                    setAmount(String(item.balanceAmount));
                    setPickerOpen(false);
                  }}
                  style={styles.orderOption}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={typography.bodyMedium}>{item.customer.name}</Text>
                    <Text style={typography.caption}>{item.orderNumber}</Text>
                  </View>
                  <Text style={[typography.bodyMedium, typography.money, { color: colors.danger }]}>
                    {formatINR(item.balanceAmount)}
                  </Text>
                </Pressable>
              )}
            />
          )}
        </SafeAreaView>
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
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  selectorBox: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  methodsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  orderOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.md + 2,
  },
});
