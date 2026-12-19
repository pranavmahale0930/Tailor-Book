import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { customersApi } from '@/api/customers.api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorState,
  FilterChip,
  LoadingState,
  SearchBar,
} from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage, formatINR, formatPhone } from '@/utils/format';
import type { CustomerListItem } from '@/types';

export default function CustomersScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 280);
  const [withBalanceOnly, setWithBalanceOnly] = useState(false);

  const [items, setItems] = useState<CustomerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await customersApi.list({
          search: debouncedSearch || undefined,
          withBalanceOnly,
          limit: 50,
        });
        setItems(res.items);
      } catch (err) {
        setError(extractErrorMessage(err, t('common.networkError')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, withBalanceOnly, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topControls}>
        <View style={styles.searchRow}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t('customers.searchPlaceholder')}
            style={{ flex: 1 }}
          />
          <AppButton
            label={t('common.add')}
            icon="plus"
            onPress={() => router.push('/customers/new')}
            style={styles.addBtn}
          />
        </View>
        <View style={styles.chipsRow}>
          <FilterChip
            label={t('common.all')}
            selected={!withBalanceOnly}
            onPress={() => setWithBalanceOnly(false)}
          />
          <FilterChip
            label={t('customers.withBalance')}
            selected={withBalanceOnly}
            onPress={() => setWithBalanceOnly(true)}
          />
        </View>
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
              title={t('customers.noCustomers')}
              actionLabel={t('customers.newCustomer')}
              onAction={() => router.push('/customers/new')}
            />
          }
          renderItem={({ item }) => (
            <AppCard
              style={styles.customerCard}
              onPress={() => router.push(`/customers/${item.id}`)}
            >
              <View style={styles.row}>
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={typography.caption}>{formatPhone(item.phone)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {item.outstandingBalance > 0 ? (
                    <>
                      <Text style={[typography.bodyMedium, typography.money, { color: colors.danger }]}>
                        {formatINR(item.outstandingBalance)}
                      </Text>
                      <Text style={typography.label}>{t('customers.outstanding')}</Text>
                    </>
                  ) : (
                    <Text style={[typography.caption, { color: colors.success }]}>
                      {t('paymentStatus.PAID')}
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.metaFooter}>
                <Text style={typography.label}>
                  {item.totalOrders} {t('customers.orders')}
                </Text>
                <Text style={typography.label}>
                  {item.measurementCount} {t('customers.measurements')}
                </Text>
                <Text style={[typography.label, typography.money]}>
                  {t('customers.totalOrderValue')}: {formatINR(item.totalOrderValue)}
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
    padding: spacing.lg,
    paddingBottom: spacing.sm + 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addBtn: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm + 2,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm + 2,
  },
  customerCard: {
    padding: spacing.md + 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  metaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm + 2,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
