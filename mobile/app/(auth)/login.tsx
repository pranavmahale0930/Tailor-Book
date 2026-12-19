import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/store/authStore';
import { AppButton, AppCard, AppInput, FilterChip, NoticeBanner } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage } from '@/utils/format';
import { isValidPhone, normalizePhone } from '@/utils/validation';

export default function LoginScreen() {
  const { t, i18n } = useTranslation();
  const { setSession, setLanguageLocal } = useAuthStore();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentLang = i18n.language === 'mr' ? 'MR' : 'EN';

  const handleLogin = async () => {
    setError(null);
    if (!isValidPhone(phone)) {
      setError(t('auth.invalidPhone'));
      return;
    }
    if (!password.trim()) {
      setError(t('common.required'));
      return;
    }

    setLoading(true);
    try {
      const session = await authApi.login({
        phone: normalizePhone(phone),
        password,
      });
      await setSession(session.token, session.user, session.shop);
    } catch (err) {
      setError(extractErrorMessage(err, t('common.networkError')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.langRow}>
            <FilterChip
              label="English"
              selected={currentLang === 'EN'}
              onPress={() => void setLanguageLocal('EN')}
            />
            <FilterChip
              label="मराठी"
              selected={currentLang === 'MR'}
              onPress={() => void setLanguageLocal('MR')}
            />
          </View>

          <View style={styles.brandBlock}>
            <Text style={styles.brandName}>{t('app.name')}</Text>
            <Text style={typography.caption}>{t('app.tagline')}</Text>
          </View>

          <AppCard>
            <Text style={[typography.screenTitle, { marginBottom: 4 }]}>
              {t('auth.loginTitle')}
            </Text>
            <Text style={[typography.caption, { marginBottom: spacing.lg }]}>
              {t('auth.loginSubtitle')}
            </Text>

            {error ? (
              <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
            ) : null}

            <AppInput
              label={t('auth.phone')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('auth.phonePlaceholder')}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={14}
            />

            <AppInput
              label={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.passwordPlaceholder')}
              secureTextEntry
              autoCapitalize="none"
            />

            <AppButton
              label={t('auth.loginButton')}
              onPress={handleLogin}
              loading={loading}
              style={{ marginTop: spacing.sm }}
            />
          </AppCard>

          <View style={styles.footerRow}>
            <Text style={typography.caption}>{t('auth.noAccount')} </Text>
            <Link href="/(auth)/register" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.linkText}>{t('auth.createAccountLink')}</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    justifyContent: 'center',
  },
  langRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  brandBlock: {
    marginBottom: spacing.xl,
  },
  brandName: {
    fontSize: 28,
    fontWeight: '600',
    color: colors.primary,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
  },
});
