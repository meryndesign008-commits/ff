import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ColorKey } from '@/theme';
import type { IconName } from '@/types';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  flex?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label, onPress, variant = 'primary', size = 'md', icon, iconRight, loading = false, disabled = false,
  fullWidth = false, flex, accessibilityLabel, accessibilityHint, testID, style,
}: ButtonProps) {
  const t = useTheme();
  const palette: Record<ButtonVariant, { bg: ColorKey; fg: ColorKey; border: ColorKey }> = {
    primary: { bg: 'primary', fg: 'textOnPrimary', border: 'primary' },
    secondary: { bg: 'secondarySoft', fg: 'secondary', border: 'secondarySoft' },
    outline: { bg: 'transparent', fg: 'text', border: 'borderStrong' },
    ghost: { bg: 'transparent', fg: 'primary', border: 'transparent' },
    danger: { bg: 'dangerSoft', fg: 'danger', border: 'dangerSoft' },
  };
  const c = palette[variant];
  const height = { sm: t.sizes.buttonSm, md: t.sizes.buttonMd, lg: t.sizes.buttonLg }[size];
  const inactive = disabled || loading;
  return (
    <PressableScale
      haptic
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      hitSlop={size === 'sm' ? t.spacing.xs : 0}
      style={[
        {
          minHeight: height,
          paddingHorizontal: size === 'sm' ? t.spacing.md : t.spacing.xl,
          borderRadius: t.radius.pill,
          backgroundColor: t.colors[c.bg],
          borderWidth: t.sizes.hairline,
          borderColor: t.colors[c.border],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: t.spacing.sm,
          opacity: disabled ? t.opacity.disabled : 1,
          alignSelf: fullWidth || flex !== undefined ? 'stretch' : 'flex-start',
          flex,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={t.colors[c.fg]} size="small" />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'sm' ? 'sm' : 'md'} color={c.fg} /> : null}
          <Text variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'} color={c.fg} numberOfLines={1}>
            {label}
          </Text>
          {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 'sm' : 'md'} color={c.fg} /> : null}
        </>
      )}
    </PressableScale>
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  color?: ColorKey;
  bg?: ColorKey;
  badge?: number;
  disabled?: boolean;
  testID?: string;
  size?: 'md' | 'lg';
}

/** 44x44 minimum touch target icon button with an optional numeric badge. */
export function IconButton({ icon, onPress, accessibilityLabel, color = 'text', bg, badge, disabled, testID, size = 'lg' }: IconButtonProps) {
  const t = useTheme();
  const label = badge ? `${accessibilityLabel}, ${badge} new` : accessibilityLabel;
  return (
    <PressableScale
      haptic
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: t.sizes.touch,
        height: t.sizes.touch,
        borderRadius: t.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg ? t.colors[bg] : undefined,
        opacity: disabled ? t.opacity.disabled : 1,
      }}
    >
      <Icon name={icon} size={size} color={color} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: t.spacing.xs,
            right: t.spacing.xs,
            minWidth: t.sizes.iconSm,
            height: t.sizes.iconSm,
            paddingHorizontal: t.spacing.xs,
            borderRadius: t.radius.pill,
            backgroundColor: t.colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="overline" color="textOnPrimary" style={{ letterSpacing: 0 }}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}
