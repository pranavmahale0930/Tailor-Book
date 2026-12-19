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
import {
  AppCard,
  DividerRow,
  ErrorState,
  FilterChip,
  LoadingState,
  SectionHeader,
} from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage, formatINR, formatPercentDelta } from '@/utils/format';
import type { AnalyticsPeriod, PaymentMethod, ReportData } from '@/types';

export default function ReportsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await analyticsApi.getReport(period);
        setData(res);
      } catch (err) {
        setError(extractErrorMessage(err, t('common.networkError')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const periods: Array<{ key: AnalyticsPeriod; label: string }> = [
    { key: 'today', label: t('reports.periods.today') },
    { key: 'week', label: t('reports.periods.week') },
    { key: 'month', label: t('reports.periods.month') },
    { key: 'year', label: t('reports.periods.year') },
  ];

  const methods: PaymentMethod[] = ['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
      }
    >
      {/* Period Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.periodRow}
      >
        {periods.map((p) => (
          <FilterChip
            key={p.key}
            label={p.label}
            selected={period === p.key}
            onPress={() => setPeriod(p.key)}
          />
        ))}
      </ScrollView>

      {loading && !data ? (
        <LoadingState message={t('common.loading')} />
      ) : error && !data ? (
        <ErrorState
          message={error}
          retryLabel={t('common.retry')}
          onRetry={() => void load()}
        />
      ) : data ? (
        <>
          {/* Collections Overview (Daily / Weekly / Monthly / Yearly) */}
          <SectionHeader
            title={t('reports.collectionsOverview')}
            style={{ marginTop: spacing.lg }}
          />
          <AppCard style={styles.summaryGridCard}>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryCell}>
                <Text style={typography.label}>{t('reports.daily')}</Text>
                <Text style={[typography.metricMedium, { marginTop: 2 }]}>
                  {formatINR(data.collectionsSummary.daily)}
                </Text>
              </View>
              <View style={styles.summaryCell}>
                <Text style={typography.label}>{t('reports.weekly')}</Text>
                <Text style={[typography.metricMedium, { marginTop: 2 }]}>
                  {formatINR(data.collectionsSummary.weekly)}
                </Text>
              </View>
              <View style={styles.summaryCell}>
                <Text style={typography.label}>{t('reports.monthly')}</Text>
                <Text style={[typography.metricMedium, { marginTop: 2 }]}>
                  {formatINR(data.collectionsSummary.monthly)}
                </Text>
              </View>
              <View style={styles.summaryCell}>
                <Text style={typography.label}>{t('reports.yearly')}</Text>
                <Text style={[typography.metricMedium, { marginTop: 2 }]}>
                  {formatINR(data.collectionsSummary.yearly)}
                </Text>
              </View>
            </View>
          </AppCard>

          {/* Key Financial Distinctions */}
          <View style={styles.kpiStack}>
            <AppCard style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>{t('reports.collected')}</Text>
                  <Text style={typography.label}>{t('reports.collectedHelp')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[typography.metricLarge, { color: colors.success }]}>
                    {formatINR(data.metrics.totalCollected)}
                  </Text>
                  <Text style={typography.label}>
                    {formatPercentDelta(data.comparison.collectedChangePct)}{' '}
                    {t('reports.vsPrevious')}
                  </Text>
                </View>
              </View>
            </AppCard>

            <AppCard style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>{t('reports.orderValue')}</Text>
                  <Text style={typography.label}>{t('reports.orderValueHelp')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={typography.metricLarge}>
                    {formatINR(data.metrics.totalOrderValue)}
                  </Text>
                  <Text style={typography.label}>
                    {formatPercentDelta(data.comparison.orderValueChangePct)}{' '}
                    {t('reports.vsPrevious')}
                  </Text>
                </View>
              </View>
            </AppCard>

            <AppCard style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.bodyMedium}>{t('reports.outstanding')}</Text>
                  <Text style={typography.label}>{t('reports.outstandingHelp')}</Text>
                </View>
                <Text style={[typography.metricLarge, { color: colors.danger }]}>
                  {formatINR(data.metrics.outstandingBalance)}
                </Text>
              </View>
            </AppCard>

            <AppCard style={styles.kpiCard}>
              <DividerRow
                label={`${t('reports.deliveredValue')} (${data.metrics.deliveredOrderCount})`}
                value={formatINR(data.metrics.deliveredOrderValue)}
                bold
              />
              <DividerRow
                label={t('reports.orderCount')}
                value={String(data.metrics.orderCount)}
              />
              <DividerRow
                label={t('reports.avgOrderValue')}
                value={formatINR(data.metrics.averageOrderValue)}
              />
            </AppCard>
          </View>

          {/* Payment Methods Breakdown */}
          <SectionHeader
            title={t('reports.byPaymentMethod')}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard>
            {methods.map((method) => (
              <DividerRow
                key={method}
                label={t(`paymentMethod.${method}`)}
                value={formatINR(data.collectionsByMethod[method] ?? 0)}
              />
            ))}
          </AppCard>

          {/* Service-wise Revenue */}
          <SectionHeader
            title={t('reports.serviceRevenue')}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard style={{ padding: data.serviceWiseRevenue.length > 0 ? 0 : spacing.lg }}>
            {data.serviceWiseRevenue.length === 0 ? (
              <Text style={[typography.caption, { textAlign: 'center' }]}>
                {t('reports.noServiceData')}
              </Text>
            ) : (
              data.serviceWiseRevenue.map((svc, idx) => (
                <View
                  key={`${svc.serviceId ?? svc.serviceName}-${idx}`}
                  style={[styles.listRow, idx > 0 && styles.listRowBorder]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={typography.bodyMedium}>{svc.serviceName}</Text>
                    <Text style={typography.label}>
                      {svc.quantity} {t('reports.qtyLabel')} · {svc.orderCount}{' '}
                      {t('reports.ordersCount')}
                    </Text>
                  </View>
                  <Text style={[typography.bodyMedium, typography.money]}>
                    {formatINR(svc.revenue)}
                  </Text>
                </View>
              ))
            )}
          </AppCard>

          {/* Customer-wise Pending Balances */}
          <SectionHeader
            title={t('reports.pendingCustomers')}
            style={{ marginTop: spacing.xl }}
          />
          <AppCard
            style={{
              padding: data.customerPendingBalances.length > 0 ? 0 : spacing.lg,
            }}
          >
            {data.customerPendingBalances.length === 0 ? (
              <Text style={[typography.caption, { textAlign: 'center' }]}>
                {t('reports.noPendingCustomers')}
              </Text>
            ) : (
              data.customerPendingBalances.map((cust, idx) => (
                <Pressable
                  key={cust.customerId}
                  onPress={() => router.push(`/customers/${cust.customerId}`)}
                  style={({ pressed }) => [
                    styles.listRow,
                    idx > 0 && styles.listRowBorder,
                    pressed && { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={typography.bodyMedium}>{cust.customerName}</Text>
                    <Text style={typography.label}>
                      {cust.pendingOrders} {t('reports.ordersCount')}
                    </Text>
                  </View>
                  <Text
                    style={[
                      typography.bodyMedium,
                      typography.money,
                      { color: colors.danger },
                    ]}
                  >
                    {formatINR(cust.outstandingBalance)}
                  </Text>
                </Pressable>
              ))
            )}
          </AppCard>
        </>
      ) : null}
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
  periodRow: {
    gap: spacing.sm,
  },
  summaryGridCard: {
    padding: spacing.md,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  summaryCell: {
    width: '50%',
    paddingHorizontal: spacing.xs,
  },
  kpiStack: {
    gap: spacing.sm + 2,
    marginTop: spacing.md,
  },
  kpiCard: {
    padding: spacing.md + 2,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
