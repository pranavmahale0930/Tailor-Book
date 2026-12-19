import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { measurementsApi } from '@/api/measurements.api';
import { GARMENT_TYPES, MEASUREMENT_FIELDS } from '@/constants';
import { AppButton, AppCard, AppInput, FilterChip, NoticeBanner } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { extractErrorMessage } from '@/utils/format';
import type { GarmentType, MeasurementUnit } from '@/types';

interface CustomFieldRow {
  key: string;
  value: string;
}

export default function NewMeasurementScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ customerId: string; customerName?: string }>();

  const [garmentType, setGarmentType] = useState<GarmentType>('BLOUSE');
  const [unit, setUnit] = useState<MeasurementUnit>('INCH');
  const [customGarmentName, setCustomGarmentName] = useState('');
  const [label, setLabel] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [customFields, setCustomFields] = useState<CustomFieldRow[]>([
    { key: '', value: '' },
    { key: '', value: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGarmentChange = (next: GarmentType) => {
    setGarmentType(next);
    setValues({});
    setError(null);
  };

  const handleSave = async () => {
    if (!params.customerId) return;
    setError(null);

    if (garmentType === 'CUSTOM' && !customGarmentName.trim()) {
      setError(t('measurements.customNameRequired'));
      return;
    }

    const payloadValues: Record<string, number | string> = {};
    if (garmentType === 'CUSTOM') {
      for (const row of customFields) {
        const k = row.key.trim();
        const v = row.value.trim();
        if (!k || !v) continue;
        const num = Number(v);
        payloadValues[k] = Number.isFinite(num) && num > 0 ? num : v;
      }
    } else {
      for (const [k, v] of Object.entries(values)) {
        const trimmed = v.trim();
        if (!trimmed) continue;
        const num = Number(trimmed);
        if (!Number.isFinite(num) || num <= 0) {
          setError(`${t(`measurementFields.${k}`)}: ${t('validation.invalidNumber')}`);
          return;
        }
        payloadValues[k] = num;
      }
    }

    if (Object.keys(payloadValues).length === 0) {
      setError(t('measurements.enterOneValue'));
      return;
    }

    setSaving(true);
    try {
      await measurementsApi.create({
        customerId: params.customerId,
        garmentType,
        customGarmentName: garmentType === 'CUSTOM' ? customGarmentName.trim() : null,
        label: label.trim() || null,
        unit,
        values: payloadValues,
        notes: notes.trim() || null,
      });
      router.back();
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  const fields =
    garmentType === 'CUSTOM' ? [] : MEASUREMENT_FIELDS[garmentType];

  return (
    <>
      <Stack.Screen
        options={{
          title: params.customerName
            ? `${t('measurements.title')} · ${params.customerName}`
            : t('measurements.title'),
        }}
      />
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

            <Text style={[typography.label, { marginBottom: spacing.sm }]}>
              {t('measurements.garmentType')}
            </Text>
            <View style={styles.chipWrap}>
              {GARMENT_TYPES.map((g) => (
                <FilterChip
                  key={g}
                  label={t(`garment.${g}`)}
                  selected={garmentType === g}
                  onPress={() => handleGarmentChange(g)}
                />
              ))}
            </View>

            <Text style={[typography.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>
              {t('measurements.unit')}
            </Text>
            <View style={styles.chipWrap}>
              <FilterChip
                label={t('unit.INCH')}
                selected={unit === 'INCH'}
                onPress={() => setUnit('INCH')}
              />
              <FilterChip
                label={t('unit.CM')}
                selected={unit === 'CM'}
                onPress={() => setUnit('CM')}
              />
            </View>

            {garmentType === 'CUSTOM' ? (
              <AppInput
                label={t('measurements.customName')}
                value={customGarmentName}
                onChangeText={setCustomGarmentName}
                placeholder={t('measurements.customNamePlaceholder')}
                containerStyle={{ marginTop: spacing.lg }}
              />
            ) : null}

            <AppInput
              label={t('measurements.label')}
              value={label}
              onChangeText={setLabel}
              placeholder={t('measurements.labelPlaceholder')}
              containerStyle={{ marginTop: garmentType === 'CUSTOM' ? 0 : spacing.lg }}
            />
          </AppCard>

          <AppCard style={{ marginTop: spacing.md }}>
            {garmentType !== 'CUSTOM' ? (
              <View style={styles.grid}>
                {fields.map((field) => (
                  <View key={field} style={styles.gridCell}>
                    <AppInput
                      label={`${t(`measurementFields.${field}`)} (${unit === 'INCH' ? t('unit.in') : t('unit.cm')})`}
                      value={values[field] ?? ''}
                      onChangeText={(txt) =>
                        setValues((prev) => ({ ...prev, [field]: txt }))
                      }
                      keyboardType="decimal-pad"
                      placeholder="—"
                    />
                  </View>
                ))}
              </View>
            ) : (
              <View>
                {customFields.map((row, idx) => (
                  <View key={idx} style={styles.customRow}>
                    <AppInput
                      label={idx === 0 ? t('measurements.customFieldName') : undefined}
                      value={row.key}
                      onChangeText={(txt) =>
                        setCustomFields((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: txt } : r)),
                        )
                      }
                      placeholder={t('measurements.customFieldName')}
                      containerStyle={{ flex: 1.3, marginBottom: spacing.sm }}
                    />
                    <AppInput
                      label={idx === 0 ? t('measurements.customFieldValue') : undefined}
                      value={row.value}
                      onChangeText={(txt) =>
                        setCustomFields((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: txt } : r)),
                        )
                      }
                      placeholder={t('measurements.customFieldValue')}
                      keyboardType="decimal-pad"
                      containerStyle={{ flex: 1, marginBottom: spacing.sm }}
                    />
                    {customFields.length > 1 ? (
                      <Pressable
                        onPress={() =>
                          setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        hitSlop={8}
                        style={{ paddingBottom: spacing.sm + 12 }}
                      >
                        <MaterialCommunityIcons
                          name="close-circle-outline"
                          size={22}
                          color={colors.textMuted}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
                <AppButton
                  label={t('measurements.addCustomField')}
                  variant="outline"
                  icon="plus"
                  onPress={() => setCustomFields((prev) => [...prev, { key: '', value: '' }])}
                  style={{ marginTop: spacing.xs }}
                />
              </View>
            )}

            <AppInput
              label={t('measurements.notes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('common.optional')}
              multiline
              containerStyle={{ marginTop: spacing.sm }}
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
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCell: {
    width: '48%',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
});
