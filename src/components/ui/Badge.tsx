import { View } from 'react-native';

import { COUNTRIES } from '@/config/countries';
import { useTheme, type ColorKey } from '@/theme';
import type { CountryCode, IconName } from '@/types';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type Tone = 'neutral' | 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export const TONES: Record<Tone, { bg: ColorKey; fg: ColorKey }> = {
  neutral: { bg: 'surfaceAlt', fg: 'text' },
  primary: { bg: 'primarySoft', fg: 'primary' },
  secondary: { bg: 'secondarySoft', fg: 'secondary' },
  accent: { bg: 'accentSoft', fg: 'accent' },
  success: { bg: 'successSoft', fg: 'success' },
  warning: { bg: 'warningSoft', fg: 'warning' },
  danger: { bg: 'dangerSoft', fg: 'danger' },
  info: { bg: 'infoSoft', fg: 'info' },
};

interface BadgeProps {
  label: string;
  tone?: Tone;
  icon?: IconName;
  solid?: boolean;
}

/** Status pill. Always pairs colour with text (and usually an icon) so meaning never relies on colour alone. */
export function Badge({ label, tone = 'neutral', icon, solid }: BadgeProps) {
  const t = useTheme();
  const c = TONES[tone];
  const fg: ColorKey = solid ? (tone === 'primary' ? 'textOnPrimary' : 'textInverse') : c.fg;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: t.spacing.xs,
        paddingHorizontal: t.spacing.sm,
        paddingVertical: t.spacing.xxs,
        borderRadius: t.radius.pill,
        backgroundColor: solid ? t.colors[tone === 'neutral' ? 'surfaceInverse' : c.fg] : t.colors[c.bg],
      }}
    >
      {icon ? <Icon name={icon} size="xs" color={fg} /> : null}
      <Text variant="caption" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

interface OriginBadgeProps {
  origin: CountryCode;
  compact?: boolean;
}

/** Product origin: flag + text, never colour-only. */
export function OriginBadge({ origin, compact }: OriginBadgeProps) {
  const t = useTheme();
  const c = COUNTRIES[origin];
  return (
    <View
      accessible
      accessibilityLabel={`Ships from ${c.name}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: t.spacing.xs,
        paddingHorizontal: t.spacing.sm,
        paddingVertical: t.spacing.xxs,
        borderRadius: t.radius.pill,
        backgroundColor: t.colors.surface,
        borderWidth: t.sizes.hairline,
        borderColor: t.colors.border,
      }}
    >
      <Text variant="caption">{c.flag}</Text>
      <Text variant="caption" numberOfLines={1}>
        {compact ? c.shortName : `From ${c.shortName}`}
      </Text>
    </View>
  );
}

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  icon?: IconName;
  testID?: string;
}

export function Chip({ label, selected, onPress, onRemove, icon, testID }: ChipProps) {
  const t = useTheme();
  const fg: ColorKey = selected ? 'textOnPrimary' : 'text';
  const vertical = (t.sizes.touch - t.sizes.buttonSm) / 2;
  return (
    <PressableScale
      testID={testID}
      haptic
      onPress={onRemove ?? onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      accessibilityLabel={onRemove ? `Remove filter ${label}` : label}
      hitSlop={{ top: vertical, bottom: vertical }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.xs,
        minHeight: t.sizes.buttonSm,
        paddingHorizontal: t.spacing.md,
        borderRadius: t.radius.pill,
        borderWidth: t.sizes.hairline,
        borderColor: selected ? t.colors.primary : t.colors.border,
        backgroundColor: selected ? t.colors.primary : t.colors.surface,
      }}
    >
      {icon ? <Icon name={icon} size="sm" color={fg} /> : null}
      <Text variant="smallStrong" color={fg} numberOfLines={1}>
        {label}
      </Text>
      {onRemove ? <Icon name="close" size="sm" color={fg} /> : selected ? <Icon name="checkmark" size="sm" color={fg} /> : null}
    </PressableScale>
  );
}
