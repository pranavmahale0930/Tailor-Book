import React, { useEffect, useMemo, useState } from 'react';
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
import {
  AppButton,
  AppCard,
  AppInput,
  DividerRow,
  LoadingState,
  NoticeBanner,
} from '@/components/ui';
import { ServiceSelectorModal } from '@/components/selectors';
import { colors, radii, spacing, typography } from '@/theme';
import { extractErrorMessage, formatDate, formatINR } from '@/utils/format';
import type { ServiceItem } from '@/types';

interface EditItem {
  key: string;
  serviceId: string | null;
  serviceName: string;
  quantity: string;
  unitPrice: string;
  notes: string;
  measurementId: string | null;
}

export default function EditOrderScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [orderNumber, setOrderNumber] = useState('');
  const [paidAmount, setPaidAmount] = useState(0);
  const [deliveryDate, setDeliveryDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [items, setItems] = useState<EditItem[]>([]);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    ordersApi
      .getById(id)
      .then((order) => {
        setOrderNumber(order.orderNumber);
        setPaidAmount(order.paidAmount);
        setDeliveryDate(new Date(order.expectedDeliveryDate));
        setNotes(order.notes || '');
        setItems(
          order.items.map((it) => ({
            key: it.id,
            serviceId: it.serviceId,
            serviceName: it.serviceNameSnapshot,
            quantity: String(it.quantity),
            unitPrice: String(it.unitPrice),
            notes: it.notes || '',
            measurementId: it.measurementId,
          })),
        );
      })
      .catch((err) => setError(extractErrorMessage(err, t('common.error'))))
      .finally(() => setLoading(false));
  }, [id, t]);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
        0,
      ),
    [items],
  );

  const handleAddService = (svc: ServiceItem) => {
    setItems((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        serviceId: svc.id,
        serviceName: lang === 'mr' && svc.nameMr ? svc.nameMr : svc.name,
        quantity: '1',
        unitPrice: String(svc.defaultPrice),
        notes: '',
        measurementId: null,
      },
    ]);
  };

  const handleSave = async () => {
    if (!id) return;
    setError(null);
    if (items.length === 0) {
      setError(t('orders.addItemFirst'));
      return;
    }

    setSaving(true);
    try {
      await ordersApi.update(id, {
        expectedDeliveryDate: deliveryDate.toISOString(),
        notes: notes.trim() || null,
        reason: reason.trim() || undefined,
        items: items.map((it) => ({
          serviceId: it.serviceId,
          serviceName: it.serviceName,
          quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
          unitPrice: Math.max(0, Number(it.unitPrice) || 0),
          notes: it.notes.trim() || null,
          measurementId: it.measurementId,
        })),
      });
      router.back();
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: `${t('orders.editOrder')} ${orderNumber}` }} />
      {loading ? (
        <LoadingState />
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <NoticeBanner
              text={t('orders.editNotice')}
              tone="warning"
              style={{ marginBottom: spacing.md }}
            />
            {error ? (
              <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
            ) : null}

            <AppCard>
              <Text style={[typography.label, { marginBottom: 6 }]}>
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
                  onChange={(_e, d) => {
                    setShowDatePicker(Platform.OS === 'ios');
                    if (d) setDeliveryDate(d);
                  }}
                />
              ) : null}
              <AppInput
                label={t('orders.orderNotes')}
                value={notes}
                onChangeText={setNotes}
                multiline
                containerStyle={{ marginTop: spacing.md }}
              />
            </AppCard>

            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {items.map((item) => (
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
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <AppInput
                      label={t('orders.quantity')}
                      value={item.quantity}
                      onChangeText={(txt) =>
                        setItems((prev) =>
                          prev.map((it) => (it.key === item.key ? { ...it, quantity: txt } : it)),
                        )
                      }
                      keyboardType="number-pad"
                      containerStyle={{ flex: 0.7 }}
                    />
                    <AppInput
                      label={t('orders.unitPrice')}
                      value={item.unitPrice}
                      onChangeText={(txt) =>
                        setItems((prev) =>
                          prev.map((it) => (it.key === item.key ? { ...it, unitPrice: txt } : it)),
                        )
                      }
                      keyboardType="decimal-pad"
                      containerStyle={{ flex: 1 }}
                    />
                  </View>
                </AppCard>
              ))}
              <AppButton
                label={t('orders.addItem')}
                variant="outline"
                icon="plus"
                onPress={() => setServiceModalOpen(true)}
              />
            </View>

            <AppCard style={{ marginTop: spacing.md }}>
              <AppInput
                label={t('payments.adjustmentReason')}
                value={reason}
                onChangeText={setReason}
                placeholder={t('common.optional')}
              />
              <DividerRow
                label={t('orders.totalAmount')}
                value={formatINR(totalAmount)}
                bold
              />
              <DividerRow
                label={t('orders.amountPaid')}
                value={formatINR(paidAmount)}
                valueStyle={{ color: colors.success }}
              />
              <DividerRow
                label={
                  totalAmount - paidAmount < 0
                    ? t('orders.creditDue')
                    : t('orders.balanceDue')
                }
                value={formatINR(Math.abs(totalAmount - paidAmount))}
                bold
              />
            </AppCard>

            <AppButton
              label={t('orders.saveChanges')}
              onPress={handleSave}
              loading={saving}
              style={{ marginTop: spacing.lg }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
      <ServiceSelectorModal
        visible={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        onSelect={handleAddService}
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
  selectorBox: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
});
