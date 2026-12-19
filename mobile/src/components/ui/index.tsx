import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radii, spacing, typography } from '@/theme';

/* -------------------------------------------------------------------------- */
/* AppCard                                                                    */
/* -------------------------------------------------------------------------- */

export function AppCard({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

/* -------------------------------------------------------------------------- */
/* AppButton                                                                  */
/* -------------------------------------------------------------------------- */

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;

  const containerStyle =
    variant === 'primary'
      ? styles.btnPrimary
      : variant === 'secondary'
        ? styles.btnSecondary
        : variant === 'outline'
          ? styles.btnOutline
          : variant === 'danger'
            ? styles.btnDanger
            : styles.btnGhost;

  const textColor =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.danger
        : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btnBase,
        containerStyle,
        pressed && !isDisabled && styles.btnPressed,
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.btnContent}>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={18} color={textColor} />
          ) : null}
          <Text style={[styles.btnText, { color: textColor }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* AppInput                                                                   */
/* -------------------------------------------------------------------------- */

export function AppInput({
  label,
  error,
  helperText,
  containerStyle,
  inputStyle,
  ...rest
}: TextInputProps & {
  label?: string;
  error?: string | null;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}) {
  return (
    <View style={[styles.inputGroup, containerStyle]}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          rest.multiline && styles.inputMultiline,
          Boolean(error) && styles.inputError,
          inputStyle,
        ]}
        {...rest}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* SearchBar                                                                  */
/* -------------------------------------------------------------------------- */

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  style,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.searchContainer, style]}>
      <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.searchInput}
        autoCorrect={false}
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* StatusBadge                                                                */
/* -------------------------------------------------------------------------- */

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function StatusBadge({
  label,
  tone = 'neutral',
  style,
}: {
  label: string;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const toneColors =
    tone === 'success'
      ? { bg: colors.successBg, border: colors.successBorder, text: colors.success }
      : tone === 'warning'
        ? { bg: colors.warningBg, border: colors.warningBorder, text: colors.warning }
        : tone === 'danger'
          ? { bg: colors.dangerBg, border: colors.dangerBorder, text: colors.danger }
          : tone === 'info'
            ? { bg: colors.infoBg, border: colors.infoBorder, text: colors.info }
            : { bg: colors.neutralBg, border: colors.neutralBorder, text: colors.neutralText };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: toneColors.bg, borderColor: toneColors.border },
        style,
      ]}
    >
      <Text style={[styles.badgeText, { color: toneColors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* SectionHeader                                                              */
/* -------------------------------------------------------------------------- */

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <Text style={typography.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* ChipFilter                                                                 */
/* -------------------------------------------------------------------------- */

export function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : styles.chipUnselected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* SegmentedControl                                                           */
/* -------------------------------------------------------------------------- */

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  style,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segmentedTrack, style]} accessibilityRole="tablist">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled }}
            style={[
              styles.segmentedOption,
              selected && styles.segmentedOptionSelected,
              disabled && styles.btnDisabled,
            ]}
          >
            <Text
              style={[
                styles.segmentedLabel,
                selected && styles.segmentedLabelSelected,
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* DividerRow                                                                 */
/* -------------------------------------------------------------------------- */

export function DividerRow({
  label,
  value,
  valueStyle,
  bold = false,
}: {
  label: string;
  value: string;
  valueStyle?: StyleProp<TextStyle>;
  bold?: boolean;
}) {
  return (
    <View style={styles.dividerRow}>
      <Text style={[bold ? typography.bodyMedium : typography.caption]}>{label}</Text>
      <Text
        style={[
          bold ? typography.bodyMedium : typography.body,
          typography.money,
          valueStyle,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* States: Loading / Empty / Error                                            */
/* -------------------------------------------------------------------------- */

export function LoadingState({ message }: { message?: string }) {
  return (
    <View style={styles.centerState}>
      <ActivityIndicator size="small" color={colors.primary} />
      {message ? <Text style={[typography.caption, { marginTop: spacing.sm }]}>{message}</Text> : null}
    </View>
  );
}

export function EmptyState({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.centerState}>
      <Text style={styles.emptyText}>{title}</Text>
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="outline"
          style={{ marginTop: spacing.md, minWidth: 160 }}
        />
      ) : null}
    </View>
  );
}

export function ErrorState({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.centerState}>
      <Text style={[typography.body, { color: colors.danger, textAlign: 'center' }]}>{message}</Text>
      <AppButton
        label={retryLabel}
        onPress={onRetry}
        variant="outline"
        style={{ marginTop: spacing.md, minWidth: 140 }}
      />
    </View>
  );
}

export function NoticeBanner({
  text,
  tone = 'neutral',
  actionLabel,
  onAction,
  style,
}: {
  text: string;
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const palette =
    tone === 'warning'
      ? { bg: colors.warningBg, border: colors.warningBorder, text: colors.warning }
      : tone === 'danger'
        ? { bg: colors.dangerBg, border: colors.dangerBorder, text: colors.danger }
        : tone === 'success'
          ? { bg: colors.successBg, border: colors.successBorder, text: colors.success }
          : { bg: colors.surfaceSubtle, border: colors.border, text: colors.textSecondary };

  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <Text style={[styles.noticeText, { color: palette.text }]}>{text}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} style={{ marginTop: spacing.xs }}>
          <Text style={[styles.noticeAction, { color: palette.text }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  cardPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  btnBase: {
    minHeight: 48,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  btnPrimary: {
    backgroundColor: colors.primary,
  },
  btnSecondary: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnOutline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnDanger: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  btnGhost: {
    backgroundColor: 'transparent',
  },
  btnPressed: {
    opacity: 0.84,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: spacing.xs + 2,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
  },
  inputMultiline: {
    minHeight: 84,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: 4,
  },
  helperText: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  searchContainer: {
    minHeight: 46,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipUnselected: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  chipTextSelected: {
    color: colors.onPrimary,
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
  },
  segmentedOption: {
    flex: 1,
    minHeight: 36,
    borderRadius: radii.sm - 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedOptionSelected: {
    backgroundColor: colors.primary,
  },
  segmentedLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  segmentedLabelSelected: {
    color: colors.onPrimary,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  centerState: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  notice: {
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 18,
  },
  noticeAction: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
