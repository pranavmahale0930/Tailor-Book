import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { servicesApi } from '@/api/services.api';
import { SERVICE_CATEGORIES } from '@/constants';
import {
  AppButton,
  AppCard,
  AppInput,
  ErrorState,
  FilterChip,
  LoadingState,
  NoticeBanner,
  StatusBadge,
} from '@/components/ui';
import { colors, radii, spacing, typography } from '@/theme';
import { extractErrorMessage, formatINR } from '@/utils/format';
import type { ServiceItem } from '@/types';

export default function ServicesSettingsScreen() {
  const { t, i18n } = useTranslation();
  const isMr = i18n.language === 'mr';

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [name, setName] = useState('');
  const [nameMr, setNameMr] = useState('');
  const [category, setCategory] = useState<string>('CUSTOM');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await servicesApi.list({ includeInactive: true });
        setServices(res);
      } catch (err) {
        setError(extractErrorMessage(err, t('common.error')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [t],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setNameMr('');
    setCategory('CUSTOM');
    setDefaultPrice('');
    setDescription('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (svc: ServiceItem) => {
    setEditing(svc);
    setName(svc.name);
    setNameMr(svc.nameMr || '');
    setCategory(svc.category);
    setDefaultPrice(String(svc.defaultPrice));
    setDescription(svc.description || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError(t('common.required'));
      return;
    }
    const price = Number(defaultPrice);
    if (!Number.isFinite(price) || price < 0) {
      setFormError(t('payments.invalidAmount'));
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await servicesApi.update(editing.id, {
          name: name.trim(),
          nameMr: nameMr.trim() || null,
          category,
          defaultPrice: price,
          description: description.trim() || null,
        });
      } else {
        await servicesApi.create({
          name: name.trim(),
          nameMr: nameMr.trim() || null,
          category,
          defaultPrice: price,
          description: description.trim() || null,
        });
      }
      setModalOpen(false);
      await load(true);
    } catch (err) {
      setFormError(extractErrorMessage(err, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (svc: ServiceItem) => {
    try {
      await servicesApi.update(svc.id, { isActive: !svc.isActive });
      await load(true);
    } catch (err) {
      Alert.alert(t('common.error'), extractErrorMessage(err, t('common.error')));
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('services.title'),
          headerRight: () => (
            <Pressable onPress={openCreate} hitSlop={10}>
              <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 15 }}>
                + {t('common.add')}
              </Text>
            </Pressable>
          ),
        }}
      />

      {loading && services.length === 0 ? (
        <LoadingState />
      ) : error && services.length === 0 ? (
        <ErrorState
          message={error}
          retryLabel={t('common.retry')}
          onRetry={() => void load()}
        />
      ) : (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
          }
        >
          <NoticeBanner
            text={t('services.priceNotice')}
            tone="neutral"
            style={{ marginBottom: spacing.md }}
          />

          <AppCard style={{ padding: 0, overflow: 'hidden' }}>
            {services.map((svc, idx) => (
              <Pressable
                key={svc.id}
                onPress={() => openEdit(svc)}
                style={[styles.row, idx > 0 && styles.rowBorder]}
              >
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Text
                      style={[
                        typography.bodyMedium,
                        !svc.isActive && { color: colors.textMuted },
                      ]}
                    >
                      {isMr && svc.nameMr ? svc.nameMr : svc.name}
                    </Text>
                    {!svc.isActive ? (
                      <StatusBadge label={t('common.inactive')} tone="neutral" />
                    ) : null}
                  </View>
                  {isMr && svc.nameMr ? (
                    <Text style={typography.caption}>{svc.name}</Text>
                  ) : null}
                  <Pressable
                    onPress={() => void handleToggleActive(svc)}
                    hitSlop={8}
                    style={{ marginTop: 4, alignSelf: 'flex-start' }}
                  >
                    <Text style={styles.toggleText}>
                      {svc.isActive ? t('services.deactivate') : t('services.activate')}
                    </Text>
                  </Pressable>
                </View>
                <Text style={[typography.bodyMedium, typography.money]}>
                  {formatINR(svc.defaultPrice)}
                </Text>
              </Pressable>
            ))}
          </AppCard>
        </ScrollView>
      )}

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={[typography.cardTitle, { marginBottom: spacing.md }]}>
                {editing ? t('services.editService') : t('services.addService')}
              </Text>
              {formError ? (
                <NoticeBanner
                  text={formError}
                  tone="danger"
                  style={{ marginBottom: spacing.md }}
                />
              ) : null}
              <AppInput
                label={t('services.name')}
                value={name}
                onChangeText={setName}
              />
              <AppInput
                label={t('services.nameMr')}
                value={nameMr}
                onChangeText={setNameMr}
              />
              <AppInput
                label={t('services.defaultPrice')}
                value={defaultPrice}
                onChangeText={setDefaultPrice}
                keyboardType="decimal-pad"
              />
              <Text style={[typography.label, { marginBottom: spacing.xs + 2 }]}>
                {t('services.category')}
              </Text>
              <View style={styles.chipWrap}>
                {SERVICE_CATEGORIES.map((cat) => (
                  <FilterChip
                    key={cat}
                    label={t(`serviceCategories.${cat}`)}
                    selected={category === cat}
                    onPress={() => setCategory(cat)}
                  />
                ))}
              </View>
              <AppInput
                label={t('services.description')}
                value={description}
                onChangeText={setDescription}
                containerStyle={{ marginTop: spacing.md }}
              />
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                <AppButton
                  label={t('common.cancel')}
                  variant="outline"
                  onPress={() => setModalOpen(false)}
                  style={{ flex: 1 }}
                />
                <AppButton
                  label={t('common.save')}
                  loading={saving}
                  onPress={() => void handleSave()}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  toggleText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.accent,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
});
