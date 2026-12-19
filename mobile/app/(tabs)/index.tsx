import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { analyticsApi } from '@/api/analytics.api';
import { useAuthStore } from '@/store/authStore';
import {
  AppButton,
  AppCard,
  ErrorState,
  LoadingState,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { getOrderStatusTone } from '@/components/ui/statusHelpers';
import { colors, radii, spacing, typography } from '@/theme';
import { extractErrorMessage, formatDate, formatINR } from '@/utils/format';
import type { DashboardData } from '@/types';

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'mr' ? 'mr' : 'en';
  const router = useRouter();
  const shop = useAuthStore((s) => s.shop);

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await analyticsApi.getDashboard();
      setData(result);
    } catch (err) {
      setError(extractErrorMessage(err, t('common.networkError')));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  if (loading && !data) {
    return <LoadingState message={t('common.loading')} />;
  }

  if (error && !data) {
    return <ErrorState message={error} retryLabel={t('common.retry')} onRetry={() => void load()} />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
      }
    >
      {shop?.name ? <Text style={styles.shopLabel}>{shop.name}</Text> : null}

      {/* Primary actions — prominent yet understated */}
      <View style={styles.actionsRow}>
        <AppButton
          label={t('home.newOrder')}
          icon="plus"
          variant="primary"
          onPress={() => router.push('/orders/new')}
          style={{ flex: 1 }}
        />
        <AppButton
          label={t('home.addPayment')}
          icon="cash-plus"
          variant="secondary"
          onPress={() => router.push('/payments/new')}
          style={{ flex: 1 }}
        />
      </View>

      {/* Financial summary */}
      <View style={styles.financialGrid}>
        <AppCard style={styles.metricHalf}>
          <Text style={typography.label}>{t('home.todayCollections')}</Text>
          <Text style={[typography.metricLarge, styles.metricVal]}>
            {formatINR(data?.todayCollections)}
          </Text>
        </AppCard>
        <AppCard style={styles.metricHalf}>
          <Text style={typography.label}>{t('home.monthlyCollections')}</Text>
          <Text style={[typography.metricLarge, styles.metricVal]}>
            {formatINR(data?.monthlyCollections)}
          </Text>
        </AppCard>
      </View>

      <AppCard
        style={styles.outstandingCard}
        onPress={() => router.push('/(tabs)/reports')}
      >
        <View style={styles.outstandingRow}>
          <View>
            <Text style={typography.label}>{t('home.outstandingBalance')}</Text>
            <Text
              style={[
                typography.metricLarge,
                styles.metricVal,
                (data?.totalOutstandingBalance ?? 0) > 0 && { color: colors.danger },
              ]}
            >
              {formatINR(data?.totalOutstandingBalance)}
            </Text>
          </View>
          <Text style={styles.viewDetailLink}>{t('common.viewAll')}</Text>
        </View>
      </AppCard>

      {/* Operational summary */}
      <View style={styles.countsGrid}>
        <Pressable
          style={styles.countTile}
          onPress={() => router.push('/(tabs)/orders')}
        >
          <Text style={styles.countValue}>{data?.activeOrders ?? 0}</Text>
          <Text style={styles.countLabel} numberOfLines={1}>
            {t('home.activeOrders')}
          </Text>
        </Pressable>
        <Pressable
          style={styles.countTile}
          onPress={() => router.push({ pathname: '/(tabs)/orders', params: { status: 'READY' } })}
        >
          <Text style={[styles.countValue, { color: colors.success }]}>
            {data?.readyToDeliverOrders ?? 0}
          </Text>
          <Text style={styles.countLabel} numberOfLines={1}>
            {t('home.readyToDeliver')}
          </Text>
        </Pressable>
        <Pressable
          style={styles.countTile}
          onPress={() =>
            router.push({ pathname: '/(tabs)/orders', params: { overdueOnly: '1' } })
          }
        >
          <Text
            style={[
              styles.countValue,
              (data?.overdueOrders ?? 0) > 0 && { color: colors.danger },
            ]}
          >
            {data?.overdueOrders ?? 0}
          </Text>
          <Text style={styles.countLabel} numberOfLines={1}>
            {t('home.overdueOrders')}
          </Text>
        </Pressable>
        <Pressable
          style={styles.countTile}
          onPress={() => router.push('/(tabs)/customers')}
        >
          <Text style={styles.countValue}>{data?.totalCustomers ?? 0}</Text>
          <Text style={styles.countLabel} numberOfLines={1}>
            {t('home.totalCustomers')}
          </Text>
        </Pressable>
      </View>

      {/* Recent orders */}
      <SectionHeader
        title={t('home.recentOrders')}
        actionLabel={t('common.viewAll')}
        onAction={() => router.push('/(tabs)/orders')}
        style={{ marginTop: spacing.xl }}
      />
      {data && data.recentOrders.length > 0 ? (
        <AppCard style={styles.listCard}>
          {data.recentOrders.map((order, idx) => (
            <Pressable
              key={order.id}
              onPress={() => router.push(`/orders/${order.id}`)}
              style={({ pressed }) => [
                styles.listRow,
                idx > 0 && styles.listRowBorder,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={{ flex: 1, paddingRight: spacing.sm }}>
                <View style={styles.rowTitleLine}>
                  <Text style={typography.bodyMedium} numberOfLines={1}>
                    {order.customer.name}
                  </Text>
                  <Text style={typography.caption}>{order.orderNumber}</Text>
                </View>
                <Text style={typography.caption} numberOfLines={1}>
                  {order.itemsSummary}
                </Text>
                <View style={[styles.rowMetaLine, { marginTop: 6 }]}>
                  <StatusBadge
                    label={t(`status.${order.status}`)}
                    tone={getOrderStatusTone(order.status)}
                  />
                  <Text style={typography.label}>
                    {t('orders.dueBy')} {formatDate(order.expectedDeliveryDate, lang)}
                  </Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[typography.bodyMedium, typography.money]}>
                  {formatINR(order.totalAmount)}
                </Text>
                {order.balanceAmount > 0 ? (
                  <Text style={[typography.label, typography.money, { color: colors.danger }]}>
                    {formatINR(order.balanceAmount)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </AppCard>
      ) : (
        <AppCard>
          <Text style={[typography.caption, { textAlign: 'center' }]}>
            {t('home.noRecentOrders')}
          </Text>
        </AppCard>
      )}

      {/* Recent payments */}
      <SectionHeader
        title={t('home.recentPayments')}
        style={{ marginTop: spacing.xl }}
      />
      {data && data.recentPayments.length > 0 ? (
        <AppCard style={styles.listCard}>
          {data.recentPayments.map((payment, idx) => (
            <Pressable
              key={payment.id}
              onPress={() => router.push(`/orders/${payment.orderId}`)}
              style={({ pressed }) => [
                styles.listRow,
                idx > 0 && styles.listRowBorder,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={typography.bodyMedium}>{payment.customer.name}</Text>
                <Text style={typography.caption}>
                  {payment.orderNumber} · {t(`paymentMethod.${payment.method}`)} ·{' '}
                  {formatDate(payment.paidAt, lang)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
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
                {payment.status === 'REVERSED' ? (
                  <Text style={[typography.label, { color: colors.danger }]}>
                    {t('payments.reversedLabel')}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </AppCard>
      ) : (
        <AppCard>
          <Text style={[typography.caption, { textAlign: 'center' }]}>
            {t('home.noRecentPayments')}
          </Text>
        </AppCard>
      )}
    </ScrollView>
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
  shopLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginBottom: spacing.lg,
  },
  financialGrid: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginBottom: spacing.sm + 2,
  },
  metricHalf: {
    flex: 1,
    padding: spacing.md + 2,
  },
  metricVal: {
    marginTop: 4,
  },
  outstandingCard: {
    padding: spacing.md + 2,
    marginBottom: spacing.md,
  },
  outstandingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewDetailLink: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  countsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  countTile: {
    width: '48.7%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  countValue: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  countLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
