import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/** SankoBridge mark: two markets joined by a bridge. */
export function BrandMark({ size = 'lg' }: { size?: 'md' | 'lg' }) {
  const t = useTheme();
  const px = size === 'lg' ? t.sizes.logo : t.sizes.thumbSm;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="SankoBridge logo"
      style={{ width: px, height: px, borderRadius: t.radius.xl, backgroundColor: t.colors.primary, alignItems: 'center', justifyContent: 'center', boxShadow: t.elevation.md }}
    >
      <Icon name="swap-horizontal" size={size === 'lg' ? 'hero' : 'xl'} color="textOnPrimary" />
    </View>
  );
}

export function BrandLockup() {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: t.spacing.md }}>
      <BrandMark />
      <Text variant="display">SankoBridge</Text>
      <Text color="textMuted">Ghana ⇄ United Kingdom marketplace</Text>
    </View>
  );
}
