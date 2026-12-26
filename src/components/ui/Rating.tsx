import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { formatCount } from '@/utils/format';
import { haptics } from '@/utils/haptics';

import { Icon, type IconSize } from './Icon';
import { Text } from './Text';

interface RatingProps {
  value: number;
  count?: number;
  size?: IconSize;
  /** Compact = single star + number (used on cards). */
  compact?: boolean;
}

export function Rating({ value, count, size = 'sm', compact }: RatingProps) {
  const t = useTheme();
  if (count === 0) {
    return (
      <Text variant="caption" color="textMuted">
        No reviews yet
      </Text>
    );
  }
  const label = `Rated ${value.toFixed(1)} out of 5${count !== undefined ? ` from ${count} reviews` : ''}`;
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
      {compact ? (
        <Icon name="star" size={size} color="star" />
      ) : (
        <View style={{ flexDirection: 'row', gap: t.spacing.xxs }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Icon key={i} name={value >= i - 0.25 ? 'star' : value >= i - 0.75 ? 'star-half' : 'star-outline'} size={size} color="star" />
          ))}
        </View>
      )}
      <Text variant="caption">{value.toFixed(1)}</Text>
      {count !== undefined ? (
        <Text variant="caption" color="textMuted">
          {`(${formatCount(count)})`}
        </Text>
      ) : null}
    </View>
  );
}

export function RatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="adjustable" accessibilityLabel={`Your rating: ${value} of 5 stars`} style={{ flexDirection: 'row', gap: t.spacing.xs }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          testID={`star-${i}`}
          accessibilityRole="button"
          accessibilityLabel={`${i} star${i > 1 ? 's' : ''}`}
          accessibilityState={{ selected: value >= i }}
          onPress={() => {
            haptics.select();
            onChange(i);
          }}
          style={{ width: t.sizes.touch, height: t.sizes.touch, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={value >= i ? 'star' : 'star-outline'} size="xl" color="star" />
        </Pressable>
      ))}
    </View>
  );
}
