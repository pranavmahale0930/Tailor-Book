import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/store/authStore';
import { AppCard, SectionHeader, SegmentedControl } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import type { Language } from '@/types';

function SettingsRow({
  icon,
  title,
  subtitle,
  rightText,
  onPress,
  danger = false,
  bordered = false,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle?: string;
  rightText?: string;
  onPress?: () => void;
  danger?: boolean;
  bordered?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        bordered && styles.rowBorder,
        pressed && onPress && { backgroundColor: colors.surfaceSubtle },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={21}
        color={danger ? colors.danger : colors.textSecondary}
      />
      <View style={styles.rowText}>
        <Text style={[typography.bodyMedium, danger && { color: colors.danger }]}>
          {title}
        </Text>
        {subtitle ? <Text style={typography.caption}>{subtitle}</Text> : null}
      </View>
      {rightText ? (
        <Text style={typography.caption}>{rightText}</Text>
      ) : onPress ? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={colors.textMuted}
        />
      ) : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user, shop, setLanguageLocal, updateSessionData, logout } = useAuthStore();
  const [changingLang, setChangingLang] = useState(false);

  const currentLang: Language = i18n.language === 'mr' ? 'MR' : 'EN';

  const handleLanguageChange = async (lang: Language) => {
    if (lang === currentLang || changingLang) return;
    setChangingLang(true);
    try {
      // Update immediately on device without logging out the user
      await setLanguageLocal(lang);
      // Persist to the authenticated account profile in PostgreSQL
      const res = await authApi.updateProfile({ language: lang });
      updateSessionData(res.user, res.shop);
    } catch {
      // Keep local preference active even if network fails temporarily
    } finally {
      setChangingLang(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert(t('settings.logout'), t('settings.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.logout'),
        style: 'destructive',
        onPress: () => void logout(),
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Shop summary */}
      <AppCard style={styles.headerCard}>
        <Text style={typography.cardTitle}>{shop?.name || t('app.name')}</Text>
        <Text style={[typography.caption, { marginTop: 2 }]}>
          {user?.name} · {user?.phone}
        </Text>
      </AppCard>

      <SectionHeader
        title={t('settings.businessSection')}
        style={{ marginTop: spacing.xl }}
      />
      <AppCard style={styles.groupCard}>
        <SettingsRow
          icon="storefront-outline"
          title={t('settings.businessProfile')}
          subtitle={t('settings.businessProfileSub')}
          onPress={() => router.push('/settings/profile')}
        />
        <SettingsRow
          icon="tag-outline"
          title={t('settings.serviceCatalog')}
          subtitle={t('settings.serviceCatalogSub')}
          onPress={() => router.push('/settings/services')}
          bordered
        />
        <SettingsRow
          icon="file-export-outline"
          title={t('settings.exportData')}
          subtitle={t('settings.exportDataSub')}
          onPress={() => router.push('/settings/export')}
          bordered
        />
      </AppCard>

      <SectionHeader
        title={t('settings.preferencesSection')}
        style={{ marginTop: spacing.xl }}
      />
      <AppCard style={styles.groupCard}>
        <View style={styles.langRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <MaterialCommunityIcons
              name="translate"
              size={21}
              color={colors.textSecondary}
            />
            <Text style={typography.bodyMedium}>{t('settings.language')}</Text>
          </View>
          <SegmentedControl<Language>
            value={currentLang}
            disabled={changingLang}
            onChange={(next) => void handleLanguageChange(next)}
            options={[
              { value: 'EN', label: 'English' },
              { value: 'MR', label: 'मराठी' },
            ]}
            style={{ width: 168 }}
          />
        </View>
        <SettingsRow
          icon="currency-inr"
          title={t('settings.currency')}
          rightText={t('common.currency')}
          bordered
        />
      </AppCard>

      <SectionHeader
        title={t('settings.accountSection')}
        style={{ marginTop: spacing.xl }}
      />
      <AppCard style={styles.groupCard}>
        <SettingsRow
          icon="shield-account-outline"
          title={t('settings.accountSettings')}
          subtitle={t('settings.accountSettingsSub')}
          onPress={() => router.push('/settings/account')}
        />
        <SettingsRow
          icon="logout"
          title={t('settings.logout')}
          onPress={confirmLogout}
          danger
          bordered
        />
      </AppCard>

      <Text style={styles.versionText}>TailorBook v1.0.0</Text>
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
  headerCard: {
    padding: spacing.lg,
  },
  groupCard: {
    padding: 0,
    overflow: 'hidden',
  },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: {
    flex: 1,
  },
  langRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xxl,
  },
});
