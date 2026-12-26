import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { RefreshControl, View } from 'react-native';

import { DeliveryLabel } from '@/components/ProductCard';
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, OriginBadge, PressableScale, Price, ProductImage, Row, Screen, Text } from '@/components/ui';
import { commerceConfig } from '@/config/commerce';
import { useAddToCart, useToggleWishlist, useWishlist } from '@/hooks/useCart';
import { useCurrency, useDeliveryCountry } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { WishlistLine } from '@/types';
import { convertMinor, formatMoney } from '@/utils/money';
import { shipsTo } from '@/utils/pricing';

function WishlistRow({ line }: { line: WishlistLine }) {
  const t = useTheme();
  const currency = useCurrency();
  const destination = useDeliveryCountry();
  const toggle = useToggleWishlist();
  const addToCart = useAddToCart();
  const { product } = line;
  const diff = line.priceAtAdd - product.price;
  const dropped = diff > 0;
  const soldOut = product.stock <= 0;
  const low = !soldOut && product.stock <= commerceConfig.orders.lowStockThreshold;
  const hasVariants = Boolean(product.variants?.length);
  const eligible = shipsTo(product, destination);

  const moveToCart = () => {
    if (hasVariants) {
      router.push(`/product/${product.id}`);
      return;
    }
    addToCart.mutate(
      { product, quantity: 1 },
      {
        onSuccess: () => {
          toggle.mutate({ product, wished: false });
          toast.action('Moved to your cart', 'View cart', () => router.push('/cart'));
        },
      },
    );
  };

  return (
    <View testID={`wishlist-row-${product.id}`} style={{ paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md, gap: t.spacing.md }}>
      <Row gap="md" align="flex-start">
        <PressableScale accessibilityRole="button" accessibilityLabel={`Open ${product.title}`} onPress={() => router.push(`/product/${product.id}`)}>
          <ProductImage uri={product.images[0]} requestWidth={t.sizes.thumbLg} width={t.sizes.thumbLg} height={t.sizes.thumbLg} radius="md" />
        </PressableScale>
        <View style={{ flex: 1, gap: t.spacing.xs }}>
          <OriginBadge origin={product.origin} />
          <Text variant="small" numberOfLines={2}>{product.title}</Text>
          <Price amount={product.price} currency={product.currency} compareAt={product.compareAtPrice} />
          <Row gap="xs" wrap>
            {dropped ? (
              <Badge testID="price-drop" label={`Price dropped ${formatMoney(convertMinor(diff, product.currency, currency), currency)}`} tone="success" icon="trending-down" />
            ) : diff < 0 ? (
              <Badge label={`Up ${formatMoney(convertMinor(-diff, product.currency, currency), currency)} since saved`} tone="neutral" icon="trending-up" />
            ) : null}
            {soldOut ? <Badge label="Sold out" tone="danger" icon="close-circle-outline" /> : low ? <Badge label={`Only ${product.stock} left`} tone="warning" icon="flame-outline" /> : <Badge label="In stock" tone="success" icon="checkmark-circle-outline" />}
          </Row>
          <DeliveryLabel product={product} />
        </View>
      </Row>
      <Row gap="md">
        <Button
          testID={`wishlist-move-${product.id}`}
          label={soldOut ? 'Sold out' : hasVariants ? 'Choose options' : 'Move to cart'}
          icon={hasVariants ? 'options-outline' : 'bag-add-outline'}
          size="sm"
          flex={1}
          disabled={soldOut || !eligible}
          loading={addToCart.isPending}
          onPress={moveToCart}
        />
        <Button testID={`wishlist-remove-${product.id}`} label="Remove" icon="trash-outline" variant="outline" size="sm" flex={1} onPress={() => toggle.mutate({ product, wished: false })} />
      </Row>
    </View>
  );
}

export default function WishlistScreen() {
  const t = useTheme();
  const { data, isPending, isError, error, refetch, isRefetching } = useWishlist();
  const renderItem = useCallback(({ item }: { item: WishlistLine }) => <WishlistRow line={item} />, []);
  const drops = (data ?? []).filter((l) => l.priceAtAdd > l.product.price).length;

  return (
    <Screen title="Wishlist" subtitle={data?.length ? `${data.length} saved${drops ? ` · ${drops} price drop${drops > 1 ? 's' : ''}` : ''}` : undefined} testID="wishlist-screen">
      {isPending ? (
        <ListSkeleton />
      ) : isError && !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <FlashList
          data={data}
          keyExtractor={(l) => l.productId}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={{ height: t.sizes.hairline, backgroundColor: t.colors.border, marginHorizontal: t.spacing.lg }} />}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={t.colors.primary} />}
          contentContainerStyle={{ paddingBottom: t.spacing.xxl }}
          ListEmptyComponent={<EmptyState testID="wishlist-empty" icon="heart-outline" title="Nothing saved yet" message="Tap the heart on any product to keep an eye on its price and stock." actionLabel="Start browsing" onAction={() => router.replace('/(tabs)')} />}
        />
      )}
    </Screen>
  );
}
