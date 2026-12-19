import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/store/authStore';
import { AppButton, AppCard, AppInput, NoticeBanner } from '@/components/ui';
import { colors, spacing } from '@/theme';
import { extractErrorMessage } from '@/utils/format';

export default function BusinessProfileScreen() {
  const { t } = useTranslation();
  const { user, shop, updateSessionData } = useAuthStore();

  const [ownerName, setOwnerName] = useState(user?.name || '');
  const [shopName, setShopName] = useState(shop?.name || '');
  const [shopPhone, setShopPhone] = useState(shop?.phone || '');
  const [shopAddress, setShopAddress] = useState(shop?.address || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'danger' } | null>(
    null,
  );

  const handleSave = async () => {
    setMessage(null);
    if (ownerName.trim().length < 2 || shopName.trim().length < 2) {
      setMessage({ text: t('common.required'), tone: 'danger' });
      return;
    }

    setSaving(true);
    try {
      const updated = await authApi.updateProfile({
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        shopPhone: shopPhone.trim() || null,
        shopAddress: shopAddress.trim() || null,
      });
      updateSessionData(updated.user, updated.shop);
      setMessage({ text: t('settings.profileSaved'), tone: 'success' });
    } catch (err) {
      setMessage({ text: extractErrorMessage(err, t('common.error')), tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('settings.businessProfile') }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard>
            {message ? (
              <NoticeBanner
                text={message.text}
                tone={message.tone}
                style={{ marginBottom: spacing.md }}
              />
            ) : null}

            <AppInput
              label={t('auth.shopName')}
              value={shopName}
              onChangeText={setShopName}
            />
            <AppInput
              label={t('auth.ownerName')}
              value={ownerName}
              onChangeText={setOwnerName}
            />
            <AppInput
              label={t('common.phone')}
              value={shopPhone}
              onChangeText={setShopPhone}
              keyboardType="phone-pad"
            />
            <AppInput
              label={t('common.address')}
              value={shopAddress}
              onChangeText={setShopAddress}
              multiline
            />

            <AppButton
              label={t('common.save')}
              onPress={handleSave}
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
