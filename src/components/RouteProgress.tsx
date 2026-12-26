import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, Text } from '@/components/ui';
import { COUNTRIES } from '@/config/countries';
import { useTheme } from '@/theme';
import type { CountryCode, IconName, ShippingMethod } from '@/types';

interface RouteProgressProps {
  origin: CountryCode;
  destination: CountryCode;
  method: ShippingMethod;
  /** 0..1 */
  progress: number;
  statusLabel: string;
}

const METHOD_ICON: Record<ShippingMethod, IconName> = { air: 'airplane', sea: 'boat', local_delivery: 'bicycle', pickup: 'storefront' };

/** Visual GH <-> UK journey: origin hub, a track that fills as the parcel moves, destination hub. */
export function RouteProgress({ origin, destination, method, progress, statusLabel }: RouteProgressProps) {
  const t = useTheme();
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = withTiming(Math.max(0, Math.min(1, progress)), { duration: t.motion.slow * 2 });
  }, [progress, value, t.motion.slow]);
  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));
  const marker = useAnimatedStyle(() => ({ left: `${value.value * 100}%` }));
  const end = (code: CountryCode, caption: string, align: 'flex-start' | 'flex-end') => (
    <View style={{ alignItems: align, gap: t.spacing.xxs }}>
      <Text variant="h2">{COUNTRIES[code].flag}</Text>
      <Text variant="smallStrong">{COUNTRIES[code].hubCity}</Text>
      <Text variant="caption" color="textMuted">
        {caption}
      </Text>
    </View>
  );
  return (
    <View
      testID="route-progress"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`From ${COUNTRIES[origin].name} to ${COUNTRIES[destination].name}. ${statusLabel}. ${Math.round(progress * 100)} percent of the journey complete`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      style={{ gap: t.spacing.md, padding: t.spacing.md, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceAlt }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {end(origin, 'Origin hub', 'flex-start')}
        {end(destination, 'Destination', 'flex-end')}
      </View>
      <View style={{ height: t.sizes.iconLg, justifyContent: 'center', marginHorizontal: t.sizes.iconLg / 2 }}>
        <View style={{ height: t.sizes.routeTrack, borderRadius: t.radius.pill, backgroundColor: t.colors.border }}>
          <Animated.View style={[{ height: t.sizes.routeTrack, borderRadius: t.radius.pill, backgroundColor: t.colors.secondary }, fill]} />
        </View>
        <Animated.View
          style={[
            {
              position: 'absolute',
              marginLeft: -t.sizes.iconLg / 2,
              width: t.sizes.iconLg,
              height: t.sizes.iconLg,
              borderRadius: t.radius.pill,
              backgroundColor: t.colors.secondary,
              alignItems: 'center',
              justifyContent: 'center',
            },
            marker,
          ]}
        >
          <Icon name={METHOD_ICON[method]} size="xs" color="background" />
        </Animated.View>
      </View>
      <Text variant="small" color="textMuted" align="center">
        {statusLabel}
      </Text>
    </View>
  );
}
