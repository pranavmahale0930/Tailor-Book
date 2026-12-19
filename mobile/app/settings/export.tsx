import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { analyticsApi } from '@/api/analytics.api';
import { useAuthStore } from '@/store/authStore';
import { AppButton, AppCard, NoticeBanner } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage, formatINR } from '@/utils/format';

export default function ExportDataScreen() {
  const { t } = useTranslation();
  const shop = useAuthStore((s) => s.shop);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  const exportCsv = async (type: 'orders' | 'payments' | 'customers') => {
    setBusy(type);
    setNotice(null);
    try {
      const csv = await analyticsApi.fetchCsv(type);
      const fileUri = `${FileSystem.cacheDirectory}tailorbook-${type}-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: `TailorBook ${type}`,
        });
      }
      setNotice({ text: t('settings.exportSuccess'), tone: 'success' });
    } catch (err) {
      setNotice({ text: extractErrorMessage(err, t('settings.exportFailed')), tone: 'danger' });
    } finally {
      setBusy(null);
    }
  };

  const exportSummaryPdf = async () => {
    setBusy('pdf');
    setNotice(null);
    try {
      const report = await analyticsApi.getReport('month');
      const html = `
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              body { font-family: Arial, sans-serif; color: #1F1B18; padding: 24px; }
              h1 { font-size: 22px; margin: 0 0 4px; }
              p.sub { color: #665E57; margin: 0 0 20px; font-size: 13px; }
              h2 { font-size: 15px; border-bottom: 1px solid #E6E0D8; padding-bottom: 6px; margin-top: 22px; }
              table { width: 100%; border-collapse: collapse; margin-top: 8px; }
              th, td { text-align: left; padding: 8px; border-bottom: 1px solid #E6E0D8; font-size: 13px; }
              td.num, th.num { text-align: right; }
            </style>
          </head>
          <body>
            <h1>${shop?.name || 'TailorBook'}</h1>
            <p class="sub">${t('settings.pdfTitle')} · ${t('settings.pdfGenerated')} ${new Date().toLocaleDateString('en-IN')}</p>
            <h2>${t('settings.pdfCollectionsSection')}</h2>
            <table>
              <tr><td>${t('home.todayCollections')}</td><td class="num">${formatINR(report.collectionsSummary.daily)}</td></tr>
              <tr><td>${t('reports.weekly')}</td><td class="num">${formatINR(report.collectionsSummary.weekly)}</td></tr>
              <tr><td>${t('reports.monthly')}</td><td class="num">${formatINR(report.collectionsSummary.monthly)}</td></tr>
              <tr><td>${t('reports.yearly')}</td><td class="num">${formatINR(report.collectionsSummary.yearly)}</td></tr>
              <tr><td>${t('reports.orderValue')}</td><td class="num">${formatINR(report.metrics.totalOrderValue)}</td></tr>
              <tr><td>${t('reports.deliveredValue')}</td><td class="num">${formatINR(report.metrics.deliveredOrderValue)}</td></tr>
              <tr><td><strong>${t('reports.outstanding')}</strong></td><td class="num"><strong>${formatINR(report.metrics.outstandingBalance)}</strong></td></tr>
            </table>
            <h2>${t('settings.pdfServiceSection')}</h2>
            <table>
              <tr><th>${t('settings.pdfServiceCol')}</th><th class="num">${t('settings.pdfQtyCol')}</th><th class="num">${t('settings.pdfRevenueCol')}</th></tr>
              ${report.serviceWiseRevenue
                .map(
                  (s) =>
                    `<tr><td>${s.serviceName}</td><td class="num">${s.quantity}</td><td class="num">${formatINR(s.revenue)}</td></tr>`,
                )
                .join('')}
            </table>
            <h2>${t('settings.pdfPendingSection')}</h2>
            <table>
              <tr><th>${t('settings.pdfCustomerCol')}</th><th>${t('settings.pdfPhoneCol')}</th><th class="num">${t('settings.pdfPendingCol')}</th></tr>
              ${report.customerPendingBalances
                .map(
                  (c) =>
                    `<tr><td>${c.customerName}</td><td>${c.phone}</td><td class="num">${formatINR(c.outstandingBalance)}</td></tr>`,
                )
                .join('')}
            </table>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'TailorBook Business Summary',
        });
      }
      setNotice({ text: t('settings.exportSuccess'), tone: 'success' });
    } catch (err) {
      setNotice({ text: extractErrorMessage(err, t('settings.exportFailed')), tone: 'danger' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('settings.exportData') }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {notice ? (
          <NoticeBanner
            text={notice.text}
            tone={notice.tone}
            style={{ marginBottom: spacing.md }}
          />
        ) : null}

        <AppCard style={{ gap: spacing.sm + 2 }}>
          <Text style={typography.caption}>{t('settings.exportDataSub')}</Text>
          <AppButton
            label={t('settings.exportSummaryPdf')}
            icon="file-pdf-box"
            loading={busy === 'pdf'}
            disabled={busy !== null && busy !== 'pdf'}
            onPress={() => void exportSummaryPdf()}
          />
          <AppButton
            label={t('settings.exportOrdersCsv')}
            variant="outline"
            icon="file-delimited-outline"
            loading={busy === 'orders'}
            disabled={busy !== null && busy !== 'orders'}
            onPress={() => void exportCsv('orders')}
          />
          <AppButton
            label={t('settings.exportPaymentsCsv')}
            variant="outline"
            icon="file-delimited-outline"
            loading={busy === 'payments'}
            disabled={busy !== null && busy !== 'payments'}
            onPress={() => void exportCsv('payments')}
          />
          <AppButton
            label={t('settings.exportCustomersCsv')}
            variant="outline"
            icon="file-delimited-outline"
            loading={busy === 'customers'}
            disabled={busy !== null && busy !== 'customers'}
            onPress={() => void exportCsv('customers')}
          />
        </AppCard>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});
