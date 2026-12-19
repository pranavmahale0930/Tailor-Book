import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ordersApi } from '@/api/orders.api';
import { PAYMENT_METHODS } from '@/constants';
import {
  AppButton,
  AppCard,
  AppInput,
  DividerRow,
  FilterChip,
  NoticeBanner,
} from '@/components/ui';
import {
  CustomerSelectorModal,
  MeasurementSelectorModal,
  ServiceSelectorModal,
} from '@/components/selectors';
import { colors, radii, spacing, typography } from '@/theme';
import {
  extractErrorMessage,
  formatDate,
  formatINR,
  generateIdempotencyKey,
} from '@/utils/format';
import type { MeasurementRecord, PaymentMethod, ServiceItem } from '@/types';

interface DraftOrderItem {
  key: string;
  serviceId: string | null;
  serviceName: string;
  quantity: string;
  unitPrice: string;
  description: string;
  notes: string;
  measurementId: string | null;
  measurementLabel: string | null;
}

export default function NewOrderScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const params = useLocalSearchParams<{ customerId?: string; customerName?: string }>();

  const defaultDelivery = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d;
  }, []);

  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(
    params.customerId && params.customerName
      ? { id: params.customerId, name: params.customerName }
      : null,
  );
  const [deliveryDate, setDeliveryDate] = useState<Date>(defaultDelivery);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftOrderItem[]>([]);

  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>('CASH');
  const [advanceRef, setAdvanceRef] = useState('');
  const [idempotencyKey] = useState(() => generateIdempotencyKey('adv'));

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [measureTargetKey, setMeasureTargetKey] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAmount = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      return sum + qty * price;
    }, 0);
  }, [items]);

  const advanceNum = Number(advanceAmount) || 0;
  const remainingPreview = Math.max(0, totalAmount - advanceNum);

  const handleAddService = (svc: ServiceItem) => {
    const displayName = lang === 'mr' && svc.nameMr ? svc.nameMr : svc.name;
    setItems((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        serviceId: svc.id,
        serviceName: displayName,
        quantity: '1',
        unitPrice: String(svc.defaultPrice),
        description: '',
        notes: '',
        measurementId: null,
        measurementLabel: null,
      },
    ]);
  };

  const handleSelectMeasurement = (m: MeasurementRecord | null) => {
    if (!measureTargetKey) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== measureTargetKey) return item;
        if (!m) {
          return { ...item, measurementId: null, measurementLabel: null };
        }
        const title =
          m.garmentType === 'CUSTOM' && m.customGarmentName
            ? m.customGarmentName
            : t(`garment.${m.garmentType}`);
        return {
          ...item,
          measurementId: m.id,
          measurementLabel: m.label ? `${title} — ${m.label}` : title,
        };
      }),
    );
    setMeasureTargetKey(null);
  };

  const updateItem = (key: string, patch: Partial<DraftOrderItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  };

  const handleCreate = async () => {
    setError(null);
    if (!customer) {
      setError(t('orders.selectCustomerFirst'));
      return;
    }
    if (items.length === 0) {
      setError(t('orders.addItemFirst'));
      return;
    }

    const mappedItems = [];
    for (const item of items) {
      const qty = Math.floor(Number(item.quantity));
      const price = Number(item.unitPrice);
      if (!Number.isFinite(qty) || qty < 1) {
        setError(`${item.serviceName}: ${t('validation.invalidQuantity')}`);
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        setError(`${item.serviceName}: ${t('validation.invalidPrice')}`);
        return;
      }
      mappedItems.push({
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        quantity: qty,
        unitPrice: price,
        description: item.description.trim() || null,
        notes: item.notes.trim() || null,
        measurementId: item.measurementId,
      });
    }

    if (advanceAmount.trim()) {
      if (!Number.isFinite(advanceNum) || advanceNum <= 0) {
        setError(t('payments.invalidAmount'));
        return;
      }
      if (advanceNum > totalAmount) {
        setError(t('orders.advanceExceedsTotal'));
        return;
      }
    }

    setSaving(true);
    try {
      const created = await ordersApi.create({
        customerId: customer.id,
        expectedDeliveryDate: deliveryDate.toISOString(),
        notes: notes.trim() || null,
        items: mappedItems,
        advancePayment:
          advanceAmount.trim() && advanceNum > 0
            ? {
                amount: advanceNum,
                method: advanceMethod,
                referenceId: advanceRef.trim() || null,
                idempotencyKey,
              }
            : null,
      });
      router.replace(`/orders/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('orders.newOrder') }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
          ) : null}

          {/* Customer & Delivery Date */}
          <AppCard>
            <Text style={styles.fieldLabel}>{t('orders.customer')}</Text>
            <Pressable
              onPress={() => setCustomerModalOpen(true)}
              style={styles.selectorBox}
            >
              <Text
                style={[
                  typography.body,
                  !customer && { color: colors.textMuted },
                ]}
              >
                {customer ? customer.name : t('orders.selectCustomer')}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={colors.textSecondary}
              />
            </Pressable>

            <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>
              {t('orders.deliveryDate')}
            </Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={styles.selectorBox}
            >
              <Text style={typography.body}>{formatDate(deliveryDate, lang)}</Text>
              <MaterialCommunityIcons
                name="calendar-outline"
                size={20}
                color={colors.textSecondary}
              />
            </Pressable>

            {showDatePicker ? (
              <DateTimePicker
                value={deliveryDate}
                mode="date"
                minimumDate={new Date(Date.now() - 24 * 60 * 60 * 1000)}
                onChange={(_event, selected) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selected) setDeliveryDate(selected);
                }}
              />
            ) : null}
          </AppCard>

          {/* Order Items */}
          <View style={styles.sectionHeader}>
            <Text style={typography.sectionTitle}>{t('orders.orderItems')}</Text>
            <Pressable onPress={() => setServiceModalOpen(true)} hitSlop={8}>
              <Text style={styles.addLink}>+ {t('orders.addItem')}</Text>
            </Pressable>
          </View>

          {items.length === 0 ? (
            <AppCard style={{ alignItems: 'center' }}>
              <Text style={[typography.caption, { marginBottom: spacing.md }]}>
                {t('orders.addItemFirst')}
              </Text>
              <AppButton
                label={t('orders.addItem')}
                variant="outline"
                icon="plus"
                onPress={() => setServiceModalOpen(true)}
              />
            </AppCard>
          ) : (
            <View style={{ gap: spacing.sm + 2 }}>
              {items.map((item) => {
                const sub =
                  Math.max(0, Number(item.quantity) || 0) *
                  Math.max(0, Number(item.unitPrice) || 0);
                return (
                  <AppCard key={item.key} style={{ padding: spacing.md + 2 }}>
                    <View style={styles.itemHeader}>
                      <Text style={[typography.cardTitle, { flex: 1 }]}>
                        {item.serviceName}
                      </Text>
                      <Pressable
                        onPress={() =>
                          setItems((prev) => prev.filter((it) => it.key !== item.key))
                        }
                        hitSlop={8}
                      >
                        <Text style={{ color: colors.danger, fontSize: 13 }}>
                          {t('orders.removeItem')}
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.itemInputsRow}>
                      <AppInput
                        label={t('orders.quantity')}
                        value={item.quantity}
                        onChangeText={(txt) => updateItem(item.key, { quantity: txt })}
                        keyboardType="number-pad"
                        containerStyle={{ flex: 0.7 }}
                      />
                      <AppInput
                        label={t('orders.unitPrice')}
                        value={item.unitPrice}
                        onChangeText={(txt) => updateItem(item.key, { unitPrice: txt })}
                        keyboardType="decimal-pad"
                        containerStyle={{ flex: 1 }}
                      />
                      <View style={styles.subtotalBox}>
                        <Text style={typography.label}>{t('orders.subtotal')}</Text>
                        <Text style={[typography.bodyMedium, typography.money, { marginTop: 10 }]}>
                          {formatINR(sub)}
                        </Text>
                      </View>
                    </View>

                    <AppInput
                      label={t('orders.itemNotes')}
                      value={item.notes}
                      onChangeText={(txt) => updateItem(item.key, { notes: txt })}
                      placeholder={t('common.optional')}
                    />

                    {customer ? (
                      <Pressable
                        onPress={() => setMeasureTargetKey(item.key)}
                        style={styles.measureAttachBtn}
                      >
                        <MaterialCommunityIcons
                          name="tape-measure"
                          size={16}
                          color={colors.accent}
                        />
                        <Text style={styles.measureAttachText}>
                          {item.measurementLabel
                            ? item.measurementLabel
                            : t('orders.attachMeasurement')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </AppCard>
                );
              })}
              <AppButton
                label={t('orders.addItem')}
                variant="outline"
                icon="plus"
                onPress={() => setServiceModalOpen(true)}
              />
            </View>
          )}

          {/* Optional Advance Payment */}
          <AppCard style={{ marginTop: spacing.lg }}>
            <Text style={[typography.sectionTitle, { marginBottom: spacing.md }]}>
              {t('orders.advancePayment')}
            </Text>
            <AppInput
              label={t('orders.advanceAmount')}
              value={advanceAmount}
              onChangeText={setAdvanceAmount}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            {advanceNum > 0 ? (
              <>
                <Text style={[styles.fieldLabel, { marginBottom: spacing.xs + 2 }]}>
                  {t('payments.method')}
                </Text>
                <View style={styles.methodsWrap}>
                  {PAYMENT_METHODS.map((m) => (
                    <FilterChip
                      key={m}
                      label={t(`paymentMethod.${m}`)}
                      selected={advanceMethod === m}
                      onPress={() => setAdvanceMethod(m)}
                    />
                  ))}
                </View>
                <AppInput
                  label={t('payments.referenceId')}
                  value={advanceRef}
                  onChangeText={setAdvanceRef}
                  placeholder={t('common.optional')}
                  containerStyle={{ marginTop: spacing.md }}
                />
              </>
            ) : null}

            <AppInput
              label={t('orders.orderNotes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('common.optional')}
              multiline
              containerStyle={{ marginTop: advanceNum > 0 ? 0 : spacing.xs }}
            />
          </AppCard>

          {/* Totals Summary */}
          <AppCard style={{ marginTop: spacing.md }}>
            <DividerRow
              label={t('orders.totalAmount')}
              value={formatINR(totalAmount)}
              bold
            />
            <DividerRow
              label={t('orders.amountPaid')}
              value={formatINR(advanceNum > 0 ? advanceNum : 0)}
              valueStyle={{ color: colors.success }}
            />
            <DividerRow
              label={t('orders.balanceDue')}
              value={formatINR(remainingPreview)}
              bold
              valueStyle={{ color: remainingPreview > 0 ? colors.danger : colors.success }}
            />
          </AppCard>

          <AppButton
            label={t('orders.createOrder')}
            onPress={handleCreate}
            loading={saving}
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <CustomerSelectorModal
        visible={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        onSelect={(c) => {
          setCustomer({ id: c.id, name: c.name });
        }}
        onAddNew={() => router.push('/customers/new')}
      />
      <ServiceSelectorModal
        visible={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        onSelect={handleAddService}
      />
      <MeasurementSelectorModal
        visible={Boolean(measureTargetKey)}
        customerId={customer?.id ?? null}
        onClose={() => setMeasureTargetKey(null)}
        onSelect={handleSelectMeasurement}
      />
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
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.sm + 2,
  },
  addLink: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  itemInputsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  subtotalBox: {
    flex: 0.9,
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  measureAttachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  measureAttachText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.accent,
  },
  methodsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
