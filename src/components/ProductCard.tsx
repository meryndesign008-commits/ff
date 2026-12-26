import { router } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { Badge, Icon, OriginBadge, PressableScale, Price, ProductImage, Rating, Text } from '@/components/ui';
import { commerceConfig } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import { useIsWished, useToggleWishlist } from '@/hooks/useCart';
import { useCurrency, useDeliveryCountry } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { Product } from '@/types';
import { convertMinor, discountPercent, formatMoney } from '@/utils/money';
import { shipsTo } from '@/utils/pricing';
import { deliveryLabel, restrictionMessage } from '@/utils/shipping';

export const WishlistButton = memo(function WishlistButton({ product, floating = true }: { product: Product; floating?: boolean }) {
  const t = useTheme();
  const wished = useIsWished(product.id);
  const toggle = useToggleWishlist();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <PressableScale
      testID={`wishlist-${product.id}`}
      accessibilityRole="button"
      accessibilityLabel={wished ? `Remove ${product.title} from wishlist` : `Add ${product.title} to wishlist`}
      accessibilityState={{ selected: wished }}
      onPress={() => {
        scale.value = withSequence(withSpring(1.3, t.motion.spring), withSpring(1, t.motion.spring));
        toggle.mutate({ product, wished: !wished });
      }}
      style={{
        width: t.sizes.touch,
        height: t.sizes.touch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: t.radius.pill,
        backgroundColor: floating ? t.colors.surface : t.colors.surfaceAlt,
        boxShadow: floating ? t.elevation.sm : undefined,
      }}
    >
      <Animated.View style={style}>
        <Icon name={wished ? 'heart' : 'heart-outline'} color={wished ? 'primary' : 'text'} size="md" />
      </Animated.View>
    </PressableScale>
  );
});

/** Text + icon line describing how the item reaches the shopper's delivery country. */
export function DeliveryLabel({ product }: { product: Product }) {
  const t = useTheme();
  const destination = useDeliveryCountry();
  if (!shipsTo(product, destination)) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
        <Icon name="ban-outline" size="xs" color="danger" />
        <Text variant="caption" color="danger" flex={1} numberOfLines={2}>
          {restrictionMessage(destination)}
        </Text>
      </View>
    );
  }
  const local = product.origin === destination;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
      <Icon name={local ? 'bicycle-outline' : 'airplane-outline'} size="xs" color={local ? 'success' : 'info'} />
      <Text variant="caption" color={local ? 'success' : 'info'} numberOfLines={1}>
        {deliveryLabel(product.origin, destination)}
      </Text>
    </View>
  );
}

interface ProductCardProps {
  product: Product;
  /** Fixed width for rails. Omit to fill the parent (grids). */
  width?: number;
  layout?: 'grid' | 'list';
}

function ProductCardBase({ product, width, layout = 'grid' }: ProductCardProps) {
  const t = useTheme();
  const currency = useCurrency();
  const pct = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= commerceConfig.orders.lowStockThreshold;
  const list = layout === 'list';
  const imageWidth = list ? t.sizes.listImage : (width ?? t.sizes.railCardWide);
  const a11y = `${product.title}, ${formatMoney(convertMinor(product.price, product.currency, currency), currency)}, from ${COUNTRIES[product.origin].name}${soldOut ? ', sold out' : ''}`;

  const image = (
    <View style={{ width: list ? t.sizes.listImage : '100%' }}>
      <ProductImage uri={product.images[0]} requestWidth={imageWidth} aspectRatio={1} radius="lg" />
      <View style={{ position: 'absolute', top: t.spacing.sm, left: t.spacing.sm, gap: t.spacing.xs }}>
        {pct > 0 ? <Badge label={`-${pct}%`} tone="primary" solid /> : null}
        {soldOut ? <Badge label="Sold out" tone="neutral" solid icon="close-circle" /> : null}
      </View>
      {!list ? (
        <View style={{ position: 'absolute', top: t.spacing.xs, right: t.spacing.xs }}>
          <WishlistButton product={product} />
        </View>
      ) : null}
    </View>
  );

  const details = (
    <View style={{ flex: list ? 1 : undefined, gap: t.spacing.xs }}>
      <OriginBadge origin={product.origin} />
      <Text variant="small" numberOfLines={2} style={{ minHeight: list ? undefined : t.typography.small.lineHeight * 2 }}>
        {product.title}
      </Text>
      <Price amount={product.price} currency={product.currency} compareAt={product.compareAtPrice} />
      <Rating value={product.rating} count={product.reviewCount} compact />
      <DeliveryLabel product={product} />
      {lowStock ? (
        <Text variant="caption" color="warning">
          {`Only ${product.stock} left`}
        </Text>
      ) : null}
    </View>
  );

  return (
    <PressableScale
      testID={`product-card-${product.id}`}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Opens product details"
      onPress={() => router.push(`/product/${product.id}`)}
      style={{ width: list ? '100%' : width, flexDirection: list ? 'row' : 'column', gap: list ? t.spacing.md : t.spacing.sm, opacity: soldOut ? t.opacity.muted : 1 }}
    >
      {image}
      {details}
      {list ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <WishlistButton product={product} floating={false} />
        </View>
      ) : null}
    </PressableScale>
  );
}

export const ProductCard = memo(ProductCardBase);
