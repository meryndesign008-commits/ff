import { useState, type ReactNode, type Ref } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';
import type { IconName } from '@/types';

import { Icon } from './Icon';
import { Text } from './Text';

export interface InputProps extends TextInputProps {
  ref?: Ref<TextInput>;
  label?: string;
  error?: string;
  helper?: string;
  icon?: IconName;
  right?: ReactNode;
  optional?: boolean;
}

export function Input({ label, error, helper, icon, right, optional, secureTextEntry, style, onFocus, onBlur, ref, multiline, ...rest }: InputProps) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));
  const borderColor = error ? t.colors.danger : focused ? t.colors.primary : t.colors.border;
  return (
    <View style={{ gap: t.spacing.xs }}>
      {label ? (
        <Text variant="smallStrong" color="textMuted">
          {label}
          {optional ? ' (optional)' : ''}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: t.spacing.sm,
          minHeight: t.sizes.inputHeight,
          paddingHorizontal: t.spacing.md,
          paddingVertical: multiline ? t.spacing.md : 0,
          borderRadius: t.radius.md,
          borderWidth: focused || error ? t.sizes.hairline * 2 : t.sizes.hairline,
          borderColor,
          backgroundColor: t.colors.surface,
        }}
      >
        {icon ? <Icon name={icon} color="textMuted" /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? rest.placeholder}
          placeholderTextColor={t.colors.textMuted}
          secureTextEntry={hidden}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            t.typography.body,
            { flex: 1, color: t.colors.text, minHeight: multiline ? t.sizes.thumbLg : t.sizes.touch, textAlignVertical: multiline ? 'top' : 'center', outlineWidth: 0 },
            style,
          ]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            hitSlop={t.spacing.md}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} color="textMuted" />
          </Pressable>
        ) : (
          right
        )}
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" color="textMuted">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

interface FormInputProps<T extends FieldValues> extends Omit<InputProps, 'value' | 'onChangeText' | 'error'> {
  control: Control<T>;
  name: Path<T>;
  /** Optional formatter applied to every keystroke (e.g. card number grouping). */
  format?: (value: string) => string;
}

/** React Hook Form binding with inline validation messages. */
export function FormInput<T extends FieldValues>({ control, name, format, ...rest }: FormInputProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          {...rest}
          testID={rest.testID ?? `input-${name}`}
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={(v) => field.onChange(format ? format(v) : v)}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
