import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { customersApi } from '@/api/customers.api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { AppButton, AppCard, AppInput, NoticeBanner } from '@/components/ui';
import { colors, spacing } from '@/theme';
import { extractErrorMessage } from '@/utils/format';
import { isValidPhone, normalizePhone } from '@/utils/validation';

export default function NewCustomerScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [duplicate, setDuplicate] = useState<{ id: string; name: string; phone: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debouncedPhone = useDebouncedValue(phone, 350);

  useEffect(() => {
    if (!isValidPhone(debouncedPhone)) {
      setDuplicate(null);
      return;
    }
    let active = true;
    customersApi
      .checkPhone(normalizePhone(debouncedPhone))
      .then((res) => {
        if (active) setDuplicate(res.exists ? res.customer : null);
      })
      .catch(() => {
        if (active) setDuplicate(null);
      });
    return () => {
      active = false;
    };
  }, [debouncedPhone]);

  const handleSave = async () => {
    setError(null);
    if (name.trim().length < 2) {
      setError(t('common.required'));
      return;
    }
    if (!isValidPhone(phone)) {
      setError(t('auth.invalidPhone'));
      return;
    }
    if (altPhone.trim() && !isValidPhone(altPhone)) {
      setError(t('auth.invalidPhone'));
      return;
    }

    setSaving(true);
    try {
      const created = await customersApi.create({
        name: name.trim(),
        phone: normalizePhone(phone),
        altPhone: altPhone.trim() ? normalizePhone(altPhone) : null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      });
      router.replace(`/customers/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('customers.newCustomer') }} />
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

            <AppInput
              label={t('customers.name')}
              value={name}
              onChangeText={setName}
              placeholder={t('customers.name')}
            />

            <AppInput
              label={t('customers.phone')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('auth.phonePlaceholder')}
              keyboardType="phone-pad"
              maxLength={14}
            />

            {duplicate ? (
              <NoticeBanner
                tone="warning"
                text={`${t('customers.duplicateWarning')} ${duplicate.name} (${duplicate.phone})`}
                actionLabel={t('customers.viewExisting')}
                onAction={() => router.replace(`/customers/${duplicate.id}`)}
                style={{ marginBottom: spacing.md }}
              />
            ) : null}

            <AppInput
              label={t('customers.altPhone')}
              value={altPhone}
              onChangeText={setAltPhone}
              placeholder={t('common.optional')}
              keyboardType="phone-pad"
              maxLength={14}
            />

            <AppInput
              label={t('customers.address')}
              value={address}
              onChangeText={setAddress}
              placeholder={t('common.optional')}
              multiline
            />

            <AppInput
              label={t('customers.notes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('common.optional')}
              multiline
            />

            <View style={{ marginTop: spacing.sm }}>
              <AppButton
                label={t('common.save')}
                onPress={handleSave}
                loading={saving}
                disabled={Boolean(duplicate)}
              />
            </View>
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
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
