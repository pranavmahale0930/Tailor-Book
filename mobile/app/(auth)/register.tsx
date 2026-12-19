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

export default function RegisterScreen() {
  const { t, i18n } = useTranslation();
  const { setSession, setLanguageLocal } = useAuthStore();

  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentLang = i18n.language === 'mr' ? 'MR' : 'EN';

  const handleRegister = async () => {
    setError(null);
    if (ownerName.trim().length < 2 || shopName.trim().length < 2) {
      setError(t('common.required'));
      return;
    }
    if (!isValidPhone(phone)) {
      setError(t('auth.invalidPhone'));
      return;
    }
    if (password.length < 6) {
      setError(t('auth.passwordMin'));
      return;
    }

    setLoading(true);
    try {
      const session = await authApi.register({
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        phone: normalizePhone(phone),
        password,
        language: currentLang,
        shopAddress: shopAddress.trim() || undefined,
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

          <AppCard>
            <Text style={[typography.screenTitle, { marginBottom: 4 }]}>
              {t('auth.registerTitle')}
            </Text>
            <Text style={[typography.caption, { marginBottom: spacing.lg }]}>
              {t('auth.registerSubtitle')}
            </Text>

            {error ? (
              <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
            ) : null}

            <AppInput
              label={t('auth.ownerName')}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder={t('auth.ownerNamePlaceholder')}
            />

            <AppInput
              label={t('auth.shopName')}
              value={shopName}
              onChangeText={setShopName}
              placeholder={t('auth.shopNamePlaceholder')}
            />

            <AppInput
              label={t('auth.phone')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('auth.phonePlaceholder')}
              keyboardType="phone-pad"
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

            <AppInput
              label={t('auth.shopAddress')}
              value={shopAddress}
              onChangeText={setShopAddress}
              placeholder={t('common.optional')}
              multiline
            />

            <AppButton
              label={t('auth.registerButton')}
              onPress={handleRegister}
              loading={loading}
              style={{ marginTop: spacing.sm }}
            />
          </AppCard>

          <View style={styles.footerRow}>
            <Text style={typography.caption}>{t('auth.haveAccount')} </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.linkText}>{t('auth.signInLink')}</Text>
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
    marginBottom: spacing.lg,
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
