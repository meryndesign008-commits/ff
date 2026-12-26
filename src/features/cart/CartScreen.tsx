import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { DeliverTo } from '@/components/DeliverTo';
import { PriceBreakdown } from '@/components/PriceBreakdown';
import { Badge, Button, Card, Divider, EmptyState, ErrorState, Icon, Input, ListSkeleton, Notice, OriginBadge, PressableScale, ProductImage, QuantityStepper, Row, Screen, Text } from '@/components/ui';
import { commerceConfig } from '@/config/commerce';
import { COUNTRIES, COUNTRY_CODES } from '@/config/countries';
import { useApplyCoupon, useCart, useCartQuote, useRemoveCartLine, useRemoveCoupon, useSelectAll, useUpdateCartLine } from '@/hooks/useCart';
import { errorMessage } from '@/services/api';
import { useIsAuthenticated } from '@/store/authStore';
import { useCurrency, useDeliveryCountry } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { CartLine } from '@/types';
import { formatDaysRange, formatWeight } from '@/utils/format';
import { convertMinor, formatMoney } from '@/utils/money';
import { priceLine, shipmentTitle, type ShipmentQuote } from '@/utils/pricing';
import { getRouteType, restrictionMessage } from '@/utils/shipping';

const MAX_QTY = commerceConfig.orders.maxQuantityPerLine;

const CartRow = memo(function CartRow({ line }: { line: CartLine }) {
  const t = useTheme();
  const currency = useCurrency();
  const destination = useDeliveryCountry();
  const update = useUpdateCartLine();
  const { removeWithUndo } = useRemoveCartLine();
  const priced = priceLine(line, destination, currency, commerceConfig.fx);
  const converted = priced.originalCurrency !== currency;
  const blocked = priced.restricted || priced.outOfStock;
  const wasPrice = convertMinor(line.priceAtAdd, priced.originalCurrency, currency);

  return (
    <View testID={`cart-line-${line.key}`} style={{ gap: t.spacing.sm, paddingVertical: t.spacing.md }}>
      <Row gap="md" align="flex-start">
        {!line.savedForLater ? (
          <Pressable
            testID={`cart-select-${line.key}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: line.selected }}
            accessibilityLabel={`Include ${priced.title} in checkout`}
            hitSlop={t.spacing.md}
            onPress={() => update.mutate({ key: line.key, selected: !line.selected })}
            style={{ paddingTop: t.spacing.xl }}
          >
            <Icon name={line.selected ? 'checkbox' : 'square-outline'} size="lg" color={line.selected ? 'primary' : 'textMuted'} />
          </Pressable>
        ) : null}
        <PressableScale accessibilityRole="button" accessibilityLabel={`Open ${priced.title}`} onPress={() => router.push(`/product/${line.productId}`)}>
          <ProductImage uri={priced.image} requestWidth={t.sizes.thumb} width={t.sizes.thumb} height={t.sizes.thumb} radius="md" />
        </PressableScale>
        <View style={{ flex: 1, gap: t.spacing.xs }}>
          <Text variant="small" numberOfLines={2}>{priced.title}</Text>
          {priced.variantLabel ? <Text variant="caption" color="textMuted">{priced.variantLabel}</Text> : null}
          <Row gap="sm" wrap>
            <Text variant="bodyStrong" testID={`cart-price-${line.key}`}>{formatMoney(priced.unitPrice, currency)}</Text>
            {converted ? <Text variant="caption" color="textMuted">{`(${formatMoney(priced.originalUnitPrice, priced.originalCurrency)})`}</Text> : null}
          </Row>
          {line.savedForLater ? <OriginBadge origin={priced.origin} /> : null}
        </View>
      </Row>

      {priced.restricted ? <Notice tone="danger" icon="ban-outline" title={restrictionMessage(destination)} message={line.product.restrictionNote ?? 'Remove this item or change your delivery country to continue.'} /> : null}
      {!priced.restricted && priced.outOfStock ? <Notice tone="danger" icon="close-circle-outline" title="Sold out" message="Remove it or save it for later to continue." /> : null}
      {priced.exceedsStock ? <Notice tone="warning" icon="alert-circle-outline" title={`Only ${priced.stock} left`} message="Reduce the quantity to continue." /> : null}
      {!blocked && !priced.exceedsStock && priced.stock <= commerceConfig.orders.lowStockThreshold ? <Badge label={`Only ${priced.stock} left`} tone="warning" icon="flame-outline" /> : null}
      {priced.priceChanged && !blocked ? (
        <Badge
          label={`Price ${priced.unitPrice < wasPrice ? 'dropped' : 'went up'} from ${formatMoney(wasPrice, currency)} since you added it`}
          tone={priced.unitPrice < wasPrice ? 'success' : 'warning'}
          icon={priced.unitPrice < wasPrice ? 'trending-down' : 'trending-up'}
        />
      ) : null}

      <Row gap="sm" wrap>
        {!line.savedForLater ? (
          <QuantityStepper
            value={line.quantity}
            min={1}
            max={Math.max(Math.min(priced.stock, MAX_QTY), line.quantity > priced.stock ? line.quantity : 1)}
            disabled={priced.outOfStock}
            label={`Quantity of ${priced.title}`}
            onChange={(quantity) => update.mutate({ key: line.key, quantity })}
          />
        ) : (
          <Button testID={`cart-move-${line.key}`} label="Move to cart" size="sm" icon="bag-add-outline" variant="secondary" onPress={() => update.mutate({ key: line.key, savedForLater: false })} />
        )}
        <View style={{ flex: 1 }} />
        {!line.savedForLater ? <Button testID={`cart-save-${line.key}`} label="Save for later" size="sm" variant="ghost" onPress={() => update.mutate({ key: line.key, savedForLater: true })} /> : null}
        <Button testID={`cart-remove-${line.key}`} label="Remove" size="sm" variant="ghost" icon="trash-outline" accessibilityLabel={`Remove ${priced.title}`} onPress={() => removeWithUndo(line)} />
      </Row>
    </View>
  );
});

function ShipmentHeader({ origin, shipment }: { origin: 'GH' | 'UK'; shipment?: ShipmentQuote }) {
  const t = useTheme();
  const destination = useDeliveryCountry();
  const currency = useCurrency();
  const local = getRouteType(origin, destination) === 'local';
  return (
    <View style={{ gap: t.spacing.xs }} testID={`shipment-header-${origin}`}>
      <Row gap="sm" wrap>
        <Text variant="h3" style={{ flexShrink: 1 }}>{`${COUNTRIES[origin].flag} ${shipmentTitle(origin, destination)}`}</Text>
        <Badge label={local ? 'Local' : 'International'} tone={local ? 'success' : 'info'} icon={local ? 'bicycle-outline' : 'airplane-outline'} />
      </Row>
      {shipment ? (
        <Text variant="small" color="textMuted">
          {`${shipment.selectedOption.label} · ${shipment.fee === 0 ? 'Free' : formatMoney(shipment.fee, currency)} · ${formatDaysRange(shipment.selectedOption.etaMinDays, shipment.selectedOption.etaMaxDays)} · ${formatWeight(shipment.weightGrams)}${local ? ' · no duties' : ` · est. duties ${formatMoney(shipment.duties, currency)}`}`}
        </Text>
      ) : (
        <Text variant="small" color="textMuted">No items selected in this shipment</Text>
      )}
    </View>
  );
}

function CouponBox() {
  const t = useTheme();
  const { data } = useCart();
  const quote = useCartQuote();
  const apply = useApplyCoupon();
  const remove = useRemoveCoupon();
  const [code, setCode] = useState('');
  const status = quote.coupon;

  return (
    <Card gap="md" testID="coupon-box">
      <Row gap="sm">
        <Icon name="pricetag-outline" color="primary" />
        <Text variant="h3" flex={1}>Coupon</Text>
        <Button label="My coupons" variant="ghost" size="sm" onPress={() => router.push('/account/coupons')} />
      </Row>
      {data?.coupon ? (
        <>
          <Notice
            tone={status.state === 'applied' ? 'success' : 'warning'}
            icon={status.state === 'applied' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
            title={status.state === 'applied' ? `${data.coupon.code} applied` : `${data.coupon.code} not applied`}
            message={status.state === 'none' ? undefined : status.message}
          />
          <Button testID="coupon-remove" label="Remove coupon" variant="outline" size="sm" onPress={() => remove.mutate()} />
        </>
      ) : (
        <Row gap="sm" align="flex-start">
          <View style={{ flex: 1 }}>
            <Input
              testID="coupon-input"
              placeholder="Enter code, e.g. AKWAABA10"
              value={code}
              onChangeText={(v) => { setCode(v.toUpperCase()); apply.reset(); }}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => code.trim() && apply.mutate(code, { onSuccess: () => setCode('') })}
              error={apply.isError ? errorMessage(apply.error) : undefined}
              accessibilityLabel="Coupon code"
            />
          </View>
          <Button testID="coupon-apply" label="Apply" variant="secondary" disabled={!code.trim()} loading={apply.isPending} onPress={() => apply.mutate(code, { onSuccess: () => setCode('') })} />
        </Row>
      )}
    </Card>
  );
}

export default function CartScreen() {
  const t = useTheme();
  const authed = useIsAuthenticated();
  const destination = useDeliveryCountry();
  const { data, isPending, isError, error, refetch, isRefetching } = useCart();
  const quote = useCartQuote();
  const selectAll = useSelectAll();

  const active = useMemo(() => (data?.items ?? []).filter((i) => !i.savedForLater), [data]);
  const saved = useMemo(() => (data?.items ?? []).filter((i) => i.savedForLater), [data]);
  const allSelected = active.length > 0 && active.every((i) => i.selected);
  // Local shipment first, then international - the same order the quote uses.
  const origins = COUNTRY_CODES.filter((o) => active.some((l) => l.product.origin === o)).sort((a, b) => Number(b === destination) - Number(a === destination));

  const checkout = () => router.push(authed ? '/checkout' : { pathname: '/login', params: { redirect: '/checkout' } });

  if (isPending) return <Screen title="Cart" back={false} bottomInset={false}><ListSkeleton /></Screen>;
  if (isError && !data) return <Screen title="Cart" back={false} bottomInset={false}><ErrorState error={error} onRetry={() => refetch()} /></Screen>;

  const empty = active.length === 0 && saved.length === 0;

  return (
    <Screen
      testID="cart-screen"
      title="Cart"
      subtitle={active.length ? `${quote.itemCount} item${quote.itemCount === 1 ? '' : 's'} selected${origins.length > 1 ? ` · ${quote.shipments.length} shipments` : ''}` : undefined}
      back={false}
      bottomInset={false}
      scroll={!empty}
      refreshing={isRefetching}
      onRefresh={() => refetch()}
      footer={
        active.length ? (
          <Row gap="md">
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textMuted">Total incl. shipping & duties</Text>
              <Text variant="h2" testID="cart-total">{formatMoney(quote.total, quote.currency)}</Text>
            </View>
            <Button testID="checkout-button" label={authed ? 'Checkout' : 'Sign in to checkout'} iconRight="arrow-forward" size="lg" disabled={!quote.canCheckout} onPress={checkout} />
          </Row>
        ) : undefined
      }
    >
      {empty ? (
        <EmptyState testID="cart-empty" icon="bag-outline" title="Your cart is empty" message="Add items from Ghana and the UK - we’ll group them into shipments for you." actionLabel="Start shopping" onAction={() => router.push('/(tabs)')} />
      ) : (
        <View style={{ padding: t.spacing.lg, gap: t.spacing.lg }}>
          <Card row align="center" gap="sm" py="sm">
            <View style={{ flex: 1 }}>
              <DeliverTo />
            </View>
            {active.length ? (
              <Pressable
                testID="cart-select-all"
                accessibilityRole="checkbox"
                accessibilityState={{ checked: allSelected }}
                accessibilityLabel="Select all items"
                onPress={() => selectAll.mutate(!allSelected)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, minHeight: t.sizes.touch }}
              >
                <Icon name={allSelected ? 'checkbox' : 'square-outline'} color={allSelected ? 'primary' : 'textMuted'} />
                <Text variant="smallStrong">All</Text>
              </Pressable>
            ) : null}
          </Card>

          {quote.blockers.length && active.length ? (
            <Notice tone="danger" icon="alert-circle-outline" title="Checkout is blocked">
              {quote.blockers.map((b) => <Text key={b} variant="small" color="danger" testID="cart-blocker">{b}</Text>)}
            </Notice>
          ) : null}
          {origins.length > 1 ? <Notice tone="info" icon="git-branch-outline" title="Your cart ships as 2 shipments" message="Items from Ghana and the UK leave from different hubs, so each origin has its own delivery method, fee and tracking." /> : null}

          {origins.map((origin) => (
            <Card key={origin} gap="xs" testID={`cart-group-${origin}`}>
              <ShipmentHeader origin={origin} shipment={quote.shipments.find((s) => s.origin === origin)} />
              {active.filter((l) => l.product.origin === origin).map((line, i) => (
                <View key={line.key}>
                  {i > 0 ? <Divider /> : null}
                  <CartRow line={line} />
                </View>
              ))}
            </Card>
          ))}

          {active.length ? (
            <>
              <CouponBox />
              <Card gap="md">
                <Text variant="h3">Order summary</Text>
                <PriceBreakdown
                  currency={quote.currency}
                  subtotal={quote.subtotal}
                  discount={quote.discount}
                  shipping={quote.shipping}
                  duties={quote.duties}
                  total={quote.total}
                  itemCount={quote.itemCount}
                  couponCode={quote.coupon.state === 'applied' ? quote.coupon.coupon.code : undefined}
                  hasInternational={quote.shipments.some((s) => s.routeType === 'international')}
                />
                <Text variant="caption" color="textMuted">You can choose Air, Sea, delivery or pickup for each shipment at checkout.</Text>
              </Card>
            </>
          ) : null}

          {saved.length ? (
            <Card gap="xs" testID="saved-for-later">
              <Text variant="h3">{`Saved for later (${saved.length})`}</Text>
              {saved.map((line, i) => (
                <View key={line.key}>
                  {i > 0 ? <Divider /> : null}
                  <CartRow line={line} />
                </View>
              ))}
            </Card>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
