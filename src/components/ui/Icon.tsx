import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, type ColorKey } from '@/theme';
import type { IconName } from '@/types';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';

interface IconProps {
  name: IconName;
  size?: IconSize;
  color?: ColorKey;
}

/** Single icon family (Ionicons) for the whole app. Decorative by default; parents carry the label. */
export function Icon({ name, size = 'md', color = 'text' }: IconProps) {
  const t = useTheme();
  const px = { xs: t.sizes.iconXs, sm: t.sizes.iconSm, md: t.sizes.iconMd, lg: t.sizes.iconLg, xl: t.sizes.iconXl, hero: t.sizes.iconHero }[size];
  return <Ionicons name={name} size={px} color={t.colors[color]} accessibilityElementsHidden importantForAccessibility="no" />;
}
