import { Image, type ImageContentFit } from 'expo-image';
import { useState } from 'react';
import { PixelRatio, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type RadiusKey } from '@/theme';
import type { IconName } from '@/types';

import { Icon } from './Icon';

/** Rewrites the CDN width so lists never download full-size photos. */
export function sizedImage(uri: string, width: number): string {
  const px = Math.min(Math.ceil((width * Math.min(PixelRatio.get(), 2)) / 100) * 100, 1600);
  return uri.includes('w=') ? uri.replace(/([?&])w=\d+/, `$1w=${px}`) : uri;
}

interface ProductImageProps {
  uri?: string;
  /** Logical width used to request an appropriately sized image. */
  requestWidth: number;
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  radius?: RadiusKey;
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
  fallbackIcon?: IconName;
  style?: StyleProp<ViewStyle>;
  priority?: 'low' | 'normal' | 'high';
}

/** expo-image with disk caching, a tinted placeholder and an icon fallback if the URL fails. */
export function ProductImage({
  uri, requestWidth, width = '100%', height, aspectRatio, radius = 'none', contentFit = 'cover',
  accessibilityLabel, fallbackIcon = 'image-outline', style, priority = 'normal',
}: ProductImageProps) {
  const t = useTheme();
  const [failedUri, setFailedUri] = useState<string | undefined>(undefined);
  const failed = !uri || failedUri === uri;
  return (
    <View
      style={[
        { width, height, aspectRatio, borderRadius: t.radius[radius], overflow: 'hidden', backgroundColor: t.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
    >
      {failed ? (
        <View accessible accessibilityLabel={accessibilityLabel ? `${accessibilityLabel} (image unavailable)` : 'Image unavailable'}>
          <Icon name={fallbackIcon} size="xl" color="textMuted" />
        </View>
      ) : (
        <Image
          source={{ uri: sizedImage(uri, requestWidth) }}
          recyclingKey={uri}
          contentFit={contentFit}
          transition={t.motion.base}
          cachePolicy="memory-disk"
          priority={priority}
          accessible={Boolean(accessibilityLabel)}
          accessibilityLabel={accessibilityLabel}
          onError={() => setFailedUri(uri)}
          style={{ width: '100%', height: '100%' }}
        />
      )}
    </View>
  );
}
