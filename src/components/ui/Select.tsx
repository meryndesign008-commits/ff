import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import type { IconName } from '@/types';
import { haptics } from '@/utils/haptics';

import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  icon?: IconName;
}

interface SelectProps<T extends string> {
  label: string;
  value?: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string;
  testID?: string;
}

/** Form select that opens its options in a bottom sheet. */
export function Select<T extends string>({ label, value, options, onChange, placeholder = 'Select', error, testID }: SelectProps<T>) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text variant="smallStrong" color="textMuted">
        {label}
      </Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder}`}
        accessibilityHint="Opens a list of options"
        onPress={() => setOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: t.sizes.inputHeight,
          paddingHorizontal: t.spacing.md,
          borderRadius: t.radius.md,
          borderWidth: error ? t.sizes.hairline * 2 : t.sizes.hairline,
          borderColor: error ? t.colors.danger : t.colors.border,
          backgroundColor: t.colors.surface,
          gap: t.spacing.sm,
        }}
      >
        <Text flex={1} color={current ? 'text' : 'textMuted'} numberOfLines={1}>
          {current?.label ?? placeholder}
        </Text>
        <Icon name="chevron-down" color="textMuted" />
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.map((o) => (
          <OptionRow
            key={o.value}
            label={o.label}
            hint={o.hint}
            icon={o.icon}
            selected={o.value === value}
            onPress={() => {
              onChange(o.value);
              setOpen(false);
            }}
          />
        ))}
      </BottomSheet>
    </View>
  );
}

interface OptionRowProps {
  label: string;
  hint?: string;
  icon?: IconName;
  leading?: string;
  trailing?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  multi?: boolean;
}

/** Radio / checkbox style row used in sheets, checkout and settings. */
export function OptionRow({ label, hint, icon, leading, trailing, selected, onPress, disabled, testID, multi }: OptionRowProps) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected, disabled }}
      accessibilityLabel={`${label}${hint ? `, ${hint}` : ''}${trailing ? `, ${trailing}` : ''}`}
      disabled={disabled}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md,
        minHeight: t.sizes.buttonLg,
        paddingVertical: t.spacing.md,
        paddingHorizontal: t.spacing.md,
        borderRadius: t.radius.md,
        borderWidth: selected ? t.sizes.hairline * 2 : t.sizes.hairline,
        borderColor: selected ? t.colors.primary : t.colors.border,
        backgroundColor: t.colors.surface,
        opacity: disabled ? t.opacity.disabled : 1,
      }}
    >
      {leading ? <Text variant="h2">{leading}</Text> : icon ? <Icon name={icon} color={selected ? 'primary' : 'textMuted'} size="lg" /> : null}
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        <Text variant="bodyStrong">{label}</Text>
        {hint ? (
          <Text variant="small" color="textMuted">
            {hint}
          </Text>
        ) : null}
      </View>
      {trailing ? <Text variant="bodyStrong">{trailing}</Text> : null}
      <Icon
        name={multi ? (selected ? 'checkbox' : 'square-outline') : selected ? 'radio-button-on' : 'radio-button-off'}
        color={selected ? 'primary' : 'textMuted'}
        size="lg"
      />
    </Pressable>
  );
}
