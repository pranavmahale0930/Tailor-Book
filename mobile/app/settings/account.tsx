import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/store/authStore';
import { AppButton, AppCard, AppInput, DividerRow, NoticeBanner } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage } from '@/utils/format';

export default function AccountSettingsScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const clearLocalSession = useAuthStore((s) => s.clearLocalSession);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'danger' } | null>(
    null,
  );

  const handleChangePassword = async () => {
    setMessage(null);
    if (!currentPassword || newPassword.length < 6) {
      setMessage({ text: t('auth.passwordMin'), tone: 'danger' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ text: t('settings.passwordMismatch'), tone: 'danger' });
      return;
    }

    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      // Backend revokes all refresh tokens & increments tokenVersion on password change.
      Alert.alert(t('settings.changePassword'), t('settings.passwordUpdated'), [
        {
          text: t('common.done'),
          onPress: () => void clearLocalSession(),
        },
      ]);
    } catch (err) {
      setMessage({ text: extractErrorMessage(err, t('common.error')), tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('settings.accountSettings') }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard style={{ marginBottom: spacing.md }}>
            <DividerRow label={t('common.name')} value={user?.name || '—'} />
            <DividerRow label={t('common.phone')} value={user?.phone || '—'} />
            <DividerRow
              label={t('settings.role')}
              value={t(`roles.${user?.role || 'SHOP_OWNER'}`)}
            />
          </AppCard>

          <AppCard>
            <Text style={[typography.sectionTitle, { marginBottom: spacing.md }]}>
              {t('settings.changePassword')}
            </Text>
            {message ? (
              <NoticeBanner
                text={message.text}
                tone={message.tone}
                style={{ marginBottom: spacing.md }}
              />
            ) : null}

            <AppInput
              label={t('settings.currentPassword')}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <AppInput
              label={t('settings.newPassword')}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <AppInput
              label={t('settings.confirmPassword')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            <AppButton
              label={t('settings.changePassword')}
              onPress={handleChangePassword}
              loading={saving}
              style={{ marginTop: spacing.sm }}
            />
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});
