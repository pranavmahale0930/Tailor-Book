import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { customersApi } from '@/api/customers.api';
import { servicesApi } from '@/api/services.api';
import { measurementsApi } from '@/api/measurements.api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { EmptyState, LoadingState, SearchBar } from '@/components/ui';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDate, formatINR, formatPhone } from '@/utils/format';
import type { CustomerListItem, MeasurementRecord, ServiceItem } from '@/types';

/* -------------------------------------------------------------------------- */
/* Customer Selector                                                          */
/* -------------------------------------------------------------------------- */

export function CustomerSelectorModal({
  visible,
  onClose,
  onSelect,
  onAddNew,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (customer: { id: string; name: string; phone: string }) => void;
  onAddNew?: () => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 250);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<CustomerListItem[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    customersApi
      .list({ search: debounced || undefined, limit: 40 })
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, debounced]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={typography.screenTitle}>{t('orders.selectCustomer')}</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>
        <View style={styles.modalSearchWrap}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t('customers.searchPlaceholder')}
          />
          {onAddNew ? (
            <Pressable
              onPress={() => {
                onClose();
                onAddNew();
              }}
              style={styles.quickAddRow}
            >
              <MaterialCommunityIcons name="plus" size={18} color={colors.accent} />
              <Text style={styles.quickAddText}>{t('customers.newCustomer')}</Text>
            </Pressable>
          ) : null}
        </View>
        {loading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<EmptyState title={t('customers.noCustomers')} />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onSelect({ id: item.id, name: item.name, phone: item.phone });
                  onClose();
                }}
                style={({ pressed }) => [styles.rowItem, pressed && styles.rowPressed]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>{item.name}</Text>
                  <Text style={typography.caption}>{formatPhone(item.phone)}</Text>
                </View>
                {item.outstandingBalance > 0 ? (
                  <Text style={[typography.caption, typography.money, { color: colors.danger }]}>
                    {formatINR(item.outstandingBalance)}
                  </Text>
                ) : null}
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Service Selector                                                           */
/* -------------------------------------------------------------------------- */

export function ServiceSelectorModal({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (service: ServiceItem) => void;
}) {
  const { t, i18n } = useTranslation();
  const isMr = i18n.language === 'mr';
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 200);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ServiceItem[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    servicesApi
      .list({ includeInactive: false, search: debounced || undefined })
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, debounced]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={typography.screenTitle}>{t('services.selectService')}</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>
        <View style={styles.modalSearchWrap}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t('services.searchPlaceholder')}
          />
        </View>
        {loading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<EmptyState title={t('common.noData')} />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                style={({ pressed }) => [styles.rowItem, pressed && styles.rowPressed]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>
                    {isMr && item.nameMr ? item.nameMr : item.name}
                  </Text>
                  {isMr && item.nameMr ? (
                    <Text style={typography.caption}>{item.name}</Text>
                  ) : item.description ? (
                    <Text style={typography.caption} numberOfLines={1}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>
                <Text style={[typography.bodyMedium, typography.money]}>
                  {formatINR(item.defaultPrice)}
                </Text>
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Measurement Selector                                                       */
/* -------------------------------------------------------------------------- */

export function MeasurementSelectorModal({
  visible,
  customerId,
  onClose,
  onSelect,
}: {
  visible: boolean;
  customerId: string | null;
  onClose: () => void;
  onSelect: (measurement: MeasurementRecord | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<MeasurementRecord[]>([]);

  useEffect(() => {
    if (!visible || !customerId) return;
    let active = true;
    setLoading(true);
    measurementsApi
      .list({ customerId })
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, customerId]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={typography.screenTitle}>{t('measurements.selectMeasurement')}</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>
        <View style={styles.modalSearchWrap}>
          <Pressable
            onPress={() => {
              onSelect(null);
              onClose();
            }}
            style={styles.quickAddRow}
          >
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              {t('measurements.none')}
            </Text>
          </Pressable>
        </View>
        {loading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<EmptyState title={t('customers.noMeasurements')} />}
            renderItem={({ item }) => {
              const title =
                item.garmentType === 'CUSTOM' && item.customGarmentName
                  ? item.customGarmentName
                  : t(`garment.${item.garmentType}`);
              const preview = Object.entries(item.values)
                .slice(0, 4)
                .map(([k, v]) => `${t(`measurementFields.${k}`, { defaultValue: k })}: ${v}`)
                .join(' · ');

              return (
                <Pressable
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                  style={({ pressed }) => [styles.rowItem, pressed && styles.rowPressed]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={typography.bodyMedium}>
                      {title}
                      {item.label ? ` — ${item.label}` : ''}
                    </Text>
                    <Text style={typography.caption} numberOfLines={1}>
                      {preview} ({t(`unit.${item.unit}`)})
                    </Text>
                    <Text style={[typography.label, { marginTop: 2 }]}>
                      {formatDate(item.measuredAt, lang)}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalSafe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  modalSearchWrap: {
    padding: spacing.lg,
    paddingBottom: spacing.sm,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm + 2,
  },
  quickAddText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md + 2,
    marginBottom: spacing.sm,
  },
  rowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
});
