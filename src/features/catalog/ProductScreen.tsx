import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Platform, ScrollView, Share, View } from 'react-native';

import { DeliverTo } from '@/components/DeliverTo';
import { Gallery } from '@/components/Gallery';
import { WishlistButton } from '@/components/ProductCard';
import { ProductRail } from '@/components/ProductRail';
import {
  Avatar, Badge, Button, Card, Chip, Divider, ErrorState, FormInput, Icon, IconButton, Notice, OriginBadge, PressableScale, Price, ProductImage,
  QuantityStepper, Rating, Row, Screen, SectionHeader, Skeleton, Text,
} from '@/components/ui';
import { commerceConfig } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import { useAddToCart, useCartCount } from '@/hooks/useCart';
import { useAskQuestion, useProduct } from '@/hooks/useCatalog';
import { useContentWidth } from '@/hooks/useLayout';
import { useIsAuthenticated } from '@/store/authStore';
import { useCurrency, useDeliveryCountry, useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { Product, ProductDetail, Review } from '@/types';
import { formatCount, formatDate, formatDaysRange, formatEtaRange, formatWeight } from '@/utils/format';
import { convertMinor, formatMoney } from '@/utils/money';
import { shipsTo, stockOf, unitPriceOf } from '@/utils/pricing';
import { estimateDuties, getRouteType, getShippingOptions, restrictionMessage } from '@/utils/shipping';
import { questionSchema, type QuestionForm } from '@/utils/validation';

const LOW = commerceConfig.orders.lowStockThreshold;
const MAX_QTY = commerceConfig.orders.maxQuantityPerLine;

function StockLine({ stock }: { stock: number }) {
  if (stock <= 0) return <Badge label="Sold out" tone="danger" icon="close-circle-outline" />;
  if (stock <= LOW) return <Badge label={`Only ${stock} left - order soon`} tone="warning" icon="flame-outline" />;
  return <Badge label="In stock" tone="success" icon="checkmark-circle-outline" />;
}

/** Origin / delivery panel: route, methods, cost, arrival and duties for the chosen quantity. */
function DeliveryPanel({ product, unitPrice, quantity }: { product: Product; unitPrice: number; quantity: number }) {
  const t = useTheme();
  const destination = useDeliveryCountry();
  const currency = useCurrency();
  const route = getRouteType(product.origin, destination);
  const eligible = shipsTo(product, destination);
  const subtotal = convertMinor(unitPrice, product.currency, currency) * quantity;
  const options = getShippingOptions({ origin: product.origin, destination, weightGrams: product.weightGrams * quantity, itemsSubtotal: subtotal, currency });
  const dutyRate = commerceConfig.duties[destination].rate;

  return (
    <Card gap="md" testID="delivery-panel">
      <Row gap="sm">
        <Text variant="h3" flex={1}>Delivery</Text>
        <DeliverTo compact />
      </Row>
      <Row gap="sm" wrap>
        <Text variant="bodyStrong" testID="delivery-route">{`${COUNTRIES[product.origin].flag} ${COUNTRIES[product.origin].shortName}  →  ${COUNTRIES[destination].flag} ${COUNTRIES[destination].shortName}`}</Text>
        <Badge label={route === 'local' ? 'Local delivery' : 'International'} tone={route === 'local' ? 'success' : 'info'} icon={route === 'local' ? 'bicycle-outline' : 'airplane-outline'} />
      </Row>
      {!eligible ? (
        <Notice tone="danger" icon="ban-outline" title={restrictionMessage(destination)} message={product.restrictionNote ?? 'This item is export-restricted.'} />
      ) : (
        <>
          {options.map((o) => (
            <Row key={o.method} gap="md" align="flex-start" testID={`delivery-option-${o.method}`}>
              <Icon name={o.method === 'air' ? 'airplane-outline' : o.method === 'sea' ? 'boat-outline' : o.method === 'pickup' ? 'storefront-outline' : 'bicycle-outline'} color="textMuted" />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{o.label}</Text>
                <Text variant="small" color="textMuted">{`Arrives ${formatEtaRange(o.etaMinDays, o.etaMaxDays)} (${formatDaysRange(o.etaMinDays, o.etaMaxDays)})`}</Text>
              </View>
              <Text variant="bodyStrong">{o.fee === 0 ? 'Free' : formatMoney(o.fee, currency)}</Text>
            </Row>
          ))}
          <Divider />
          {route === 'international' ? (
            <Row gap="md" align="flex-start">
              <Icon name="shield-checkmark-outline" color="textMuted" />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">Estimated duties & taxes</Text>
                <Text variant="small" color="textMuted">{`About ${Math.round(dutyRate * 100)}% of goods + freight, paid at checkout. Nothing due on delivery.`}</Text>
              </View>
              <Text variant="bodyStrong" testID="delivery-duties">{`≈ ${formatMoney(estimateDuties(route, destination, subtotal + options[0].fee), currency)}`}</Text>
            </Row>
          ) : (
            <Row gap="md">
              <Icon name="shield-checkmark-outline" color="success" />
              <Text variant="small" color="success" flex={1} testID="delivery-no-duties">No international shipping or customs charges - this item is already in your country.</Text>
            </Row>
          )}
          <Text variant="caption" color="textMuted">{`Shipping weight ${formatWeight(product.weightGrams * quantity)}`}</Text>
        </>
      )}
    </Card>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm, paddingVertical: t.spacing.md }}>
      <Row gap="md">
        <Avatar name={review.author} size="sm" />
        <View style={{ flex: 1 }}>
          <Text variant="smallStrong">{review.author}</Text>
          <Text variant="caption" color="textMuted">{`${review.authorCity} · ${formatDate(review.createdAt)}`}</Text>
        </View>
        {review.verified ? <Badge label="Verified" tone="success" icon="checkmark-circle-outline" /> : null}
      </Row>
      <Rating value={review.rating} />
      <Text variant="bodyStrong">{review.title}</Text>
      <Text color="textMuted">{review.body}</Text>
      {review.photos.length ? (
        <Row gap="sm">
          {review.photos.map((p, i) => (
            <ProductImage key={p + i} uri={p} requestWidth={t.sizes.thumb} width={t.sizes.thumb} height={t.sizes.thumb} radius="sm" accessibilityLabel={`Photo from ${review.author}`} />
          ))}
        </Row>
      ) : null}
    </View>
  );
}

function Reviews({ detail }: { detail: ProductDetail }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const { reviewSummary: summary, reviews } = detail;
  const shown = all ? reviews : reviews.slice(0, 3);
  const photos = reviews.flatMap((r) => r.photos).slice(0, 8);
  return (
    <View style={{ gap: t.spacing.md }} testID="reviews-section">
      <SectionHeader title="Reviews" subtitle={summary.count ? `${summary.count} review${summary.count === 1 ? '' : 's'}` : undefined} />
      <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
        {summary.count === 0 ? (
          <Notice tone="info" icon="chatbubble-outline" title="No reviews yet" message="Be the first to review this once your order is delivered." />
        ) : (
          <>
            <Row gap="xl" align="center">
              <View style={{ alignItems: 'center', gap: t.spacing.xs }}>
                <Text variant="display">{summary.average.toFixed(1)}</Text>
                <Rating value={summary.average} />
              </View>
              <View style={{ flex: 1, gap: t.spacing.xs }}>
                {([5, 4, 3, 2, 1] as const).map((star) => (
                  <Row key={star} gap="sm" accessible accessibilityLabel={`${star} stars: ${summary.breakdown[star]} reviews`}>
                    <Text variant="caption" style={{ width: t.spacing.md }}>{star}</Text>
                    <Icon name="star" size="xs" color="star" />
                    <View style={{ flex: 1, height: t.sizes.progressBar, borderRadius: t.radius.pill, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' }}>
                      <View style={{ width: `${(summary.breakdown[star] / summary.count) * 100}%`, height: '100%', backgroundColor: t.colors.star }} />
                    </View>
                    <Text variant="caption" color="textMuted" align="right" style={{ width: t.spacing.xl }}>{summary.breakdown[star]}</Text>
                  </Row>
                ))}
              </View>
            </Row>
            {photos.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing.sm }}>
                {photos.map((p, i) => (
                  <ProductImage key={p + i} uri={p} requestWidth={t.sizes.thumbLg} width={t.sizes.thumbLg} height={t.sizes.thumbLg} radius="md" accessibilityLabel="Customer photo" />
                ))}
              </ScrollView>
            ) : null}
            <View>
              {shown.map((r, i) => (
                <View key={r.id}>
                  {i > 0 ? <Divider /> : null}
                  <ReviewCard review={r} />
                </View>
              ))}
            </View>
            {reviews.length > 3 ? <Button testID="toggle-reviews" label={all ? 'Show fewer reviews' : `Show all ${reviews.length} reviews`} variant="outline" fullWidth onPress={() => setAll((v) => !v)} /> : null}
          </>
        )}
      </View>
    </View>
  );
}

function Questions({ detail }: { detail: ProductDetail }) {
  const t = useTheme();
  const authed = useIsAuthenticated();
  const ask = useAskQuestion(detail.product.id);
  const { control, handleSubmit, reset } = useForm<QuestionForm>({ resolver: zodResolver(questionSchema), defaultValues: { question: '' } });
  const submit = handleSubmit(({ question }) => {
    if (!authed) {
      router.push({ pathname: '/login', params: { redirect: `/product/${detail.product.id}` } });
      return;
    }
    ask.mutate(question, { onSuccess: () => reset() });
  });
  return (
    <View style={{ gap: t.spacing.md }} testID="qa-section">
      <SectionHeader title="Questions & answers" />
      <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
        {detail.questions.length === 0 ? <Text color="textMuted">No questions yet. Ask the seller anything about this item.</Text> : null}
        {detail.questions.map((q) => (
          <View key={q.id} style={{ gap: t.spacing.xs }}>
            <Row gap="sm" align="flex-start">
              <Badge label="Q" tone="primary" />
              <Text variant="bodyStrong" flex={1}>{q.question}</Text>
            </Row>
            <Row gap="sm" align="flex-start">
              <Badge label="A" tone="secondary" />
              <Text color="textMuted" flex={1}>{q.answer ?? 'Waiting for the seller to answer.'}</Text>
            </Row>
            <Text variant="caption" color="textMuted">{`Asked by ${q.askedBy} · ${formatDate(q.createdAt)}${q.answeredBy ? ` · answered by ${q.answeredBy}` : ''}`}</Text>
          </View>
        ))}
        <FormInput control={control} name="question" label="Ask a question" placeholder="e.g. Does this come with a UK plug?" returnKeyType="send" onSubmitEditing={submit} />
        <Button testID="ask-question" label={authed ? 'Send question' : 'Sign in to ask'} variant="secondary" icon="help-circle-outline" loading={ask.isPending} onPress={submit} />
      </View>
    </View>
  );
}

function ProductSkeleton() {
  const t = useTheme();
  const width = useContentWidth();
  return (
    <View accessibilityLabel="Loading product" accessibilityRole="progressbar" style={{ gap: t.spacing.lg }}>
      <Skeleton height={Math.min(width, t.sizes.gallery)} radius="none" />
      <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
        <Skeleton height={t.typography.h1.lineHeight} width="85%" />
        <Skeleton height={t.typography.h1.lineHeight} width="40%" />
        <Skeleton height={t.sizes.thumbLg} radius="lg" />
        <Skeleton height={t.sizes.thumbLg} radius="lg" />
      </View>
    </View>
  );
}

export default function ProductScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending, isError, error, refetch, isRefetching } = useProduct(id);
  const destination = useDeliveryCountry();
  const addRecentlyViewed = useSettingsStore((s) => s.addRecentlyViewed);
  const addToCart = useAddToCart();
  const cartCount = useCartCount();
  const [variantId, setVariantId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const product = data?.product;

  useEffect(() => {
    if (product) addRecentlyViewed(product.id);
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preselect the first variant that is in stock.
  const activeVariantId = useMemo(() => {
    if (!product?.variants?.length) return undefined;
    if (variantId && product.variants.some((v) => v.id === variantId)) return variantId;
    return (product.variants.find((v) => v.stock > 0) ?? product.variants[0]).id;
  }, [product, variantId]);

  if (isPending) return <Screen title="Product" scroll><ProductSkeleton /></Screen>;
  if (isError || !data || !product) return <Screen title="Product"><ErrorState error={error} onRetry={() => refetch()} /></Screen>;

  const stock = stockOf(product, activeVariantId);
  const unitPrice = unitPriceOf(product, activeVariantId);
  const delta = unitPrice - product.price;
  const eligible = shipsTo(product, destination);
  const canBuy = eligible && stock > 0;
  const maxQty = Math.max(Math.min(stock, MAX_QTY), 1);
  const safeQty = Math.min(quantity, maxQty);

  const share = async () => {
    const message = `${product.title} on SankoBridge - sankobridge://product/${product.id}`;
    try {
      if (Platform.OS === 'web') {
        await globalThis.navigator?.clipboard?.writeText(message);
        toast.success('Link copied to clipboard');
      } else {
        await Share.share({ message });
      }
    } catch {
      toast.info('Sharing isn’t available on this device');
    }
  };

  const add = (thenCheckout: boolean) => {
    addToCart.mutate(
      { product, variantId: activeVariantId, quantity: safeQty },
      {
        onSuccess: () => {
          if (thenCheckout) router.push('/checkout');
          else toast.action(`Added ${safeQty} to your cart`, 'View cart', () => router.push('/cart'));
        },
      },
    );
  };

  return (
    <Screen
      testID="product-screen"
      title={product.brand}
      scroll
      refreshing={isRefetching}
      onRefresh={() => refetch()}
      right={
        <Row>
          <IconButton testID="product-share" icon="share-outline" accessibilityLabel="Share this product" onPress={share} />
          <IconButton testID="product-cart" icon="bag-outline" accessibilityLabel="Open cart" badge={cartCount} onPress={() => router.push('/cart')} />
        </Row>
      }
      footer={
        <View style={{ gap: t.spacing.sm }}>
          {!eligible ? <Text variant="smallStrong" color="danger" align="center" testID="product-restricted">{restrictionMessage(destination)}</Text> : null}
          <Row gap="md">
            <WishlistButton product={product} floating={false} />
            <Button testID="add-to-cart" label={stock <= 0 ? 'Sold out' : 'Add to cart'} variant="outline" icon="bag-add-outline" flex={1} disabled={!canBuy} loading={addToCart.isPending} onPress={() => add(false)} />
            <Button testID="buy-now" label="Buy now" flex={1} disabled={!canBuy || addToCart.isPending} onPress={() => add(true)} />
          </Row>
        </View>
      }
    >
      <View style={{ gap: t.spacing.xl }}>
        <Gallery images={product.images} title={product.title} index={imageIndex} onIndexChange={setImageIndex} />

        <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
          <Row gap="sm" wrap>
            <OriginBadge origin={product.origin} />
            {product.flashDeal ? <Badge label="Flash deal" tone="primary" icon="flash-outline" /> : null}
          </Row>
          <Text variant="h1" testID="product-title">{product.title}</Text>
          <Row gap="md" wrap>
            <Rating value={product.rating} count={product.reviewCount} />
            <Text variant="caption" color="textMuted">{`${formatCount(product.soldCount)} sold`}</Text>
          </Row>
          <Price amount={unitPrice} currency={product.currency} compareAt={product.compareAtPrice ? product.compareAtPrice + delta : undefined} size="lg" showOriginal showDiscount />
          <StockLine stock={stock} />

          {product.variants?.length ? (
            <View style={{ gap: t.spacing.sm }}>
              <Text variant="smallStrong" color="textMuted">{`${product.variantName}: ${product.variants.find((v) => v.id === activeVariantId)?.label ?? ''}`}</Text>
              <Row gap="sm" wrap>
                {product.variants.map((v) => (
                  <Chip
                    key={v.id}
                    testID={`variant-${v.id}`}
                    label={v.stock <= 0 ? `${v.label} (sold out)` : v.priceDelta ? `${v.label} ${formatMoney(v.priceDelta, product.currency, { showSign: true, trimZeros: true })}` : v.label}
                    selected={v.id === activeVariantId}
                    onPress={() => {
                      setVariantId(v.id);
                      setQuantity(1);
                      if (v.imageIndex !== undefined) setImageIndex(v.imageIndex);
                    }}
                  />
                ))}
              </Row>
            </View>
          ) : null}

          <Row gap="md">
            <Text variant="smallStrong" color="textMuted" flex={1}>Quantity</Text>
            <QuantityStepper value={safeQty} onChange={setQuantity} max={maxQty} disabled={!canBuy} />
          </Row>

          <DeliveryPanel product={product} unitPrice={unitPrice} quantity={safeQty} />
        </View>

        <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.sm }}>
          <Text variant="h2">About this item</Text>
          <Text color="textMuted" numberOfLines={expanded ? undefined : 3}>{product.description}</Text>
          <Button label={expanded ? 'Show less' : 'Read more'} variant="ghost" size="sm" onPress={() => setExpanded((v) => !v)} />
          <Card p="none" hidden>
            {product.specs.map((s, i) => (
              <Row key={s.label} px="md" py="sm" gap="md" bg={i % 2 ? 'surface' : 'surfaceAlt'} align="flex-start">
                <Text variant="small" color="textMuted" flex={1}>{s.label}</Text>
                <Text variant="smallStrong" flex={2}>{s.value}</Text>
              </Row>
            ))}
          </Card>
          <Notice tone="info" icon="refresh-circle-outline" title={`${product.returnsDays}-day returns`} message={`Return within ${product.returnsDays} days of delivery for a refund to your original payment method. International return shipping is free for faulty items.`} />
        </View>

        <View style={{ paddingHorizontal: t.spacing.lg }}>
          <PressableScale testID="seller-card" accessibilityRole="button" accessibilityLabel={`Sold by ${data.seller.name}. Opens storefront`} onPress={() => router.push(`/seller/${data.seller.id}`)}>
            <Card row align="center" gap="md">
              <Avatar name={data.seller.name} />
              <View style={{ flex: 1, gap: t.spacing.xxs }}>
                <Row gap="xs">
                  <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{data.seller.name}</Text>
                  {data.seller.verified ? <Icon name="checkmark-circle" size="sm" color="info" /> : null}
                </Row>
                <Text variant="caption" color="textMuted">{`${COUNTRIES[data.seller.country].flag} ${data.seller.city}`}</Text>
                <Rating value={data.seller.rating} count={data.seller.reviewCount} compact />
              </View>
              <Icon name="chevron-forward" color="textMuted" />
            </Card>
          </PressableScale>
        </View>

        <Reviews detail={data} />
        <Questions detail={data} />
        <ProductRail title="You might also like" products={data.related} testID="rail-related" />
      </View>
    </Screen>
  );
}
