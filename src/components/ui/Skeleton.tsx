import { useEffect } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useGridItemWidth } from '@/hooks/useLayout';
import { useTheme, type RadiusKey } from '@/theme';

interface SkeletonProps {
  width?: DimensionValue;
  height: number;
  radius?: RadiusKey;
}

export function Skeleton({ width = '100%', height, radius = 'sm' }: SkeletonProps) {
  const t = useTheme();
  const pulse = useSharedValue(0.55);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: t.motion.shimmer }), -1, true);
  }, [pulse, t.motion.shimmer]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[{ width, height, borderRadius: t.radius[radius], backgroundColor: t.colors.skeleton }, style]} />;
}

export function ProductCardSkeleton({ width }: { width: number }) {
  const t = useTheme();
  return (
    <View style={{ width, gap: t.spacing.sm }}>
      <Skeleton height={width} radius="lg" />
      <Skeleton height={t.typography.small.lineHeight} width="90%" />
      <Skeleton height={t.typography.small.lineHeight} width="55%" />
    </View>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  const t = useTheme();
  const width = useGridItemWidth();
  return (
    <View
      accessibilityLabel="Loading products"
      accessibilityRole="progressbar"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md, padding: t.spacing.lg }}
    >
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} width={width} />
      ))}
    </View>
  );
}

export function RailSkeleton() {
  const t = useTheme();
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ flexDirection: 'row', gap: t.spacing.md, paddingHorizontal: t.spacing.lg }}>
      {[0, 1, 2].map((i) => (
        <ProductCardSkeleton key={i} width={t.sizes.railCard} />
      ))}
    </View>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const t = useTheme();
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ padding: t.spacing.lg, gap: t.spacing.lg }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: t.spacing.md, alignItems: 'center' }}>
          <Skeleton width={t.sizes.thumb} height={t.sizes.thumb} radius="md" />
          <View style={{ flex: 1, gap: t.spacing.sm }}>
            <Skeleton height={t.typography.body.lineHeight} width="80%" />
            <Skeleton height={t.typography.small.lineHeight} width="50%" />
          </View>
        </View>
      ))}
    </View>
  );
}
