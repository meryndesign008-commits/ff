import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { haptics } from '@/utils/haptics';

import { Icon } from './Icon';
import { Text } from './Text';

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label?: string;
}

export function QuantityStepper({ value, onChange, min = 1, max = 99, disabled, label = 'Quantity' }: QuantityStepperProps) {
  const t = useTheme();
  const canDec = !disabled && value > min;
  const canInc = !disabled && value < max;
  const pad = (t.sizes.touch - t.sizes.stepper) / 2;
  const button = (kind: 'dec' | 'inc', enabled: boolean) => (
    <Pressable
      testID={`qty-${kind}`}
      accessibilityRole="button"
      accessibilityLabel={kind === 'dec' ? `Decrease ${label.toLowerCase()}` : `Increase ${label.toLowerCase()}`}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      hitSlop={pad}
      onPress={() => {
        haptics.select();
        onChange(kind === 'dec' ? value - 1 : value + 1);
      }}
      style={{ width: t.sizes.stepper, height: t.sizes.stepper, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : t.opacity.disabled }}
    >
      <Icon name={kind === 'dec' ? 'remove' : 'add'} size="md" />
    </Pressable>
  );
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        borderRadius: t.radius.pill,
        borderWidth: t.sizes.hairline,
        borderColor: t.colors.border,
        backgroundColor: t.colors.surface,
      }}
    >
      {button('dec', canDec)}
      <Text variant="bodyStrong" align="center" testID="qty-value" style={{ minWidth: t.spacing.xxl }}>
        {value}
      </Text>
      {button('inc', canInc)}
    </View>
  );
}
