import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ordersApi } from '@/api/orders.api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorState,
  FilterChip,
  LoadingState,
  SearchBar,
  StatusBadge,
} from '@/components/ui';
import { getOrderStatusTone, getPaymentStatusTone } from '@/components/ui/statusHelpers';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage, formatDate, formatINR } from '@/utils/format';
import type { OrderStatus, OrderSummaryItem } from '@/types';

type FilterMode = 'ALL' | 'OVERDUE' | OrderStatus;

export default function OrdersScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string; overdueOnly?: string }>();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 280);
  const [filter, setFilter] = useState<FilterMode>(
    params.overdueOnly === '1'
      ? 'OVERDUE'
      : params.status
        ? (params.status as OrderStatus)
        : 'ALL',
  );

  const [items, setItems] = useState<OrderSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await ordersApi.list({
          search: debouncedSearch || undefined,
          status:
            filter !== 'ALL' && filter !== 'OVERDUE' ? filter : undefined,
          overdueOnly: filter === 'OVERDUE' ? true : undefined,
          limit: 50,
          sortBy: 'expectedDeliveryDate',
          sortDir: filter === 'OVERDUE' ? 'asc' : 'desc',
        });
        setItems(res.items);
      } catch (err) {
        setError(extractErrorMessage(err, t('common.networkError')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, filter, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const filters: Array<{ key: FilterMode; label: string }> = [
    { key: 'ALL', label: t('common.all') },
    { key: 'PENDING', label: t('status.PENDING') },
    { key: 'IN_PROGRESS', label: t('status.IN_PROGRESS') },
    { key: 'READY', label: t('status.READY') },
    { key: 'OVERDUE', label: t('orders.filterOverdue') },
    { key: 'DELIVERED', label: t('status.DELIVERED') },
    { key: 'CANCELLED', label: t('status.CANCELLED') },
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.topControls}>
        <View style={styles.searchRow}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t('orders.searchPlaceholder')}
            style={{ flex: 1 }}
          />
          <AppButton
            label={t('common.add')}
            icon="plus"
            onPress={() => router.push('/orders/new')}
            style={styles.addBtn}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {filters.map((f) => (
            <FilterChip
              key={f.key}
              label={f.label}
              selected={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <LoadingState message={t('common.loading')} />
      ) : error && items.length === 0 ? (
        <ErrorState
          message={error}
          retryLabel={t('common.retry')}
          onRetry={() => void load()}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={t('orders.noOrders')}
              actionLabel={t('orders.newOrder')}
              onAction={() => router.push('/orders/new')}
            />
          }
          renderItem={({ item }) => (
            <AppCard
              style={styles.orderCard}
              onPress={() => router.push(`/orders/${item.id}`)}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {item.customer.name}
                  </Text>
                  <Text style={typography.caption}>
                    {item.orderNumber} · {formatDate(item.orderDate, lang)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[typography.cardTitle, typography.money]}>
                    {formatINR(item.totalAmount)}
                  </Text>
                  {item.balanceAmount > 0 ? (
                    <Text
                      style={[
                        typography.caption,
                        typography.money,
                        { color: colors.danger, fontWeight: '500' },
                      ]}
                    >
                      {t('orders.balanceDue')}: {formatINR(item.balanceAmount)}
                    </Text>
                  ) : null}
                </View>
              </View>

              <Text style={[typography.caption, { marginTop: spacing.sm }]} numberOfLines={2}>
                {item.itemsSummary}
              </Text>

              <View style={styles.cardBottom}>
                <View style={styles.badgesRow}>
                  <StatusBadge
                    label={
                      item.isOverdue
                        ? `${t(`status.${item.status}`)} · ${t('status.OVERDUE')}`
                        : t(`status.${item.status}`)
                    }
                    tone={getOrderStatusTone(item.status, item.isOverdue)}
                  />
                  <StatusBadge
                    label={t(`paymentStatus.${item.paymentStatus}`)}
                    tone={getPaymentStatusTone(item.paymentStatus)}
                  />
                </View>
                <Text style={typography.label}>
                  {t('orders.dueBy')} {formatDate(item.expectedDeliveryDate, lang)}
                </Text>
              </View>
            </AppCard>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topControls: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm + 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  addBtn: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
  },
  chipsRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    gap: spacing.sm,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm + 2,
  },
  orderCard: {
    padding: spacing.md + 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    flexWrap: 'wrap',
  },
});
