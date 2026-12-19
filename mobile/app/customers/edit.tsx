import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { customersApi } from '@/api/customers.api';
import { AppButton, AppCard, AppInput, LoadingState, NoticeBanner } from '@/components/ui';
import { colors, spacing } from '@/theme';
import { extractErrorMessage } from '@/utils/format';
import { isValidPhone, normalizePhone } from '@/utils/validation';

export default function EditCustomerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    customersApi
      .getById(id)
      .then((c) => {
        setName(c.name);
        setPhone(c.phone);
        setAltPhone(c.altPhone || '');
        setAddress(c.address || '');
        setNotes(c.notes || '');
      })
      .catch((err) => setError(extractErrorMessage(err, t('common.error'))))
      .finally(() => setLoading(false));
  }, [id, t]);

  const handleSave = async () => {
    if (!id) return;
    setError(null);
    if (name.trim().length < 2) {
      setError(t('common.required'));
      return;
    }
    if (!isValidPhone(phone)) {
      setError(t('auth.invalidPhone'));
      return;
    }
    setSaving(true);
    try {
      await customersApi.update(id, {
        name: name.trim(),
        phone: normalizePhone(phone),
        altPhone: altPhone.trim() ? normalizePhone(altPhone) : null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      });
      router.back();
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('customers.editCustomer') }} />
      {loading ? (
        <LoadingState />
      ) : (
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
              {error ? (
                <NoticeBanner text={error} tone="danger" style={{ marginBottom: spacing.md }} />
              ) : null}

              <AppInput label={t('customers.name')} value={name} onChangeText={setName} />
              <AppInput
                label={t('customers.phone')}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={14}
              />
              <AppInput
                label={t('customers.altPhone')}
                value={altPhone}
                onChangeText={setAltPhone}
                keyboardType="phone-pad"
                maxLength={14}
              />
              <AppInput
                label={t('customers.address')}
                value={address}
                onChangeText={setAddress}
                multiline
              />
              <AppInput
                label={t('customers.notes')}
                value={notes}
                onChangeText={setNotes}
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
      )}
    </>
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
});
