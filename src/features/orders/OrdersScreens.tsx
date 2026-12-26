import { zodResolver } from '@hookform/resolvers/zod';
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { RefreshControl, Share, View } from 'react-native';

import { PhotoPicker } from '@/components/PhotoPicker';
import { PriceBreakdown } from '@/components/PriceBreakdown';
import { RouteProgress } from '@/components/RouteProgress';
import { Badge, Button, Card, ConfirmDialog, Divider, EmptyState, ErrorState, FormInput, ListSkeleton, Notice, PressableScale, ProductImage, RatingInput, Row, Screen, Segmented, Select, Text, Timeline, goBack, type TimelineStep } from '@/components/ui';
import { DEV_MENU_ENABLED } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import { useCreateReview } from '@/hooks/useAccount';
import { useProduct } from '@/hooks/useCatalog';
import { useAdvanceOrder, useCancelOrder, useOrder, useOrders, useReorder, useRequestReturn } from '@/hooks/useOrders';
import { errorMessage } from '@/services/api';
import { useIsAuthenticated } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { Order, OrderGroup, OrderShipment } from '@/types';
import { formatAddressLines, formatDate, formatDateTime, formatIsoRange } from '@/utils/format';
import { formatMoney } from '@/utils/money';
import { canCancelOrder, canReturnOrder, isFulfilled, orderGroup, orderHeadline, shipmentProgress, statusFlow, statusLabel } from '@/utils/orderStatus';
import { shipmentTitle } from '@/utils/pricing';
import { SHIPPING_METHOD_LABEL } from '@/utils/shipping';
import { returnSchema, reviewSchema, type ReturnForm, type ReviewForm } from '@/utils/validation';

const GROUPS: { value: OrderGroup; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'returns', label: 'Returns' },
];

function SignInPrompt({ redirect }: { redirect: string }) {
  return <EmptyState icon="cube-outline" title="Sign in to see your orders" message="Track shipments, start returns and reorder favourites." actionLabel="Sign in" onAction={() => router.push({ pathname: '/login', params: { redirect } })} />;
}

export function OrdersScreen() {
  const t = useTheme();
  const authed = useIsAuthenticated();
  const [group, setGroup] = useState<OrderGroup>('active');
  const { data, isPending, isError, error, refetch, isRefetching } = useOrders();
  const list = useMemo(() => (data ?? []).filter((o) => orderGroup(o) === group), [data, group]);

  const renderItem = useCallback(
    ({ item }: { item: Order }) => (
      <View style={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md }}>
        <PressableScale testID={`order-card-${item.id}`} accessibilityRole="button" accessibilityLabel={`Order ${item.number}, ${orderHeadline(item)}, ${formatMoney(item.totals.total, item.currency)}`} onPress={() => router.push(`/order/${item.id}`)}>
          <Card gap="sm">
            <Row gap="sm">
              <Text variant="bodyStrong" flex={1}>{item.number}</Text>
              <Badge label={orderHeadline(item)} tone={group === 'cancelled' ? 'danger' : group === 'completed' ? 'success' : group === 'returns' ? 'warning' : 'info'} />
            </Row>
            <Text variant="caption" color="textMuted">{`${formatDate(item.createdAt)} · ${item.shipments.length} shipment${item.shipments.length > 1 ? 's' : ''} · ${item.shipments.map((s) => COUNTRIES[s.origin].flag).join(' ')} → ${COUNTRIES[item.address.country].flag}`}</Text>
            <Row gap="sm">
              {item.items.slice(0, 4).map((i) => <ProductImage key={i.key} uri={i.image} requestWidth={t.sizes.thumbSm} width={t.sizes.thumbSm} height={t.sizes.thumbSm} radius="sm" />)}
              <View style={{ flex: 1 }} />
              <Text variant="bodyStrong">{formatMoney(item.totals.total, item.currency)}</Text>
            </Row>
          </Card>
        </PressableScale>
      </View>
    ),
    [group, t],
  );

  return (
    <Screen title="Orders" back={false} bottomInset={false} testID="orders-screen">
      {!authed ? (
        <SignInPrompt redirect="/orders" />
      ) : (
        <>
          <View style={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md }}>
            <Segmented<OrderGroup> testID="order-tabs" value={group} onChange={setGroup} options={GROUPS} />
          </View>
          {isPending ? <ListSkeleton /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : (
            <FlashList
              data={list}
              keyExtractor={(o) => o.id}
              renderItem={renderItem}
              refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={t.colors.primary} />}
              contentContainerStyle={{ paddingBottom: t.spacing.xxl }}
              ListEmptyComponent={<EmptyState testID="orders-empty" icon="cube-outline" title={`No ${group} orders`} message="When you place an order it will show up here." actionLabel="Start shopping" onAction={() => router.push('/(tabs)')} />}
            />
          )}
        </>
      )}
    </Screen>
  );
}

function ShipmentCard({ order, shipment, index }: { order: Order; shipment: OrderShipment; index: number }) {
  const t = useTheme();
  const flow = statusFlow(shipment.routeType, shipment.method);
  const currentIndex = flow.findIndex((s) => s.status === shipment.status);
  const steps: TimelineStep[] = flow.map((s, i) => {
    const event = shipment.history.find((h) => h.status === s.status);
    return { key: s.status, label: s.label, description: s.description, icon: s.icon, time: event ? formatDateTime(event.at) : undefined, state: shipment.status === 'cancelled' ? (event ? 'done' : 'upcoming') : i < currentIndex ? 'done' : i === currentIndex ? (isFulfilled(shipment.status) ? 'done' : 'current') : 'upcoming' };
  });
  const items = order.items.filter((i) => shipment.itemKeys.includes(i.key));
  return (
    <Card gap="md" testID={`shipment-${shipment.origin}`}>
      <Row gap="sm" wrap>
        <Text variant="h3" style={{ flexShrink: 1 }}>{`${COUNTRIES[shipment.origin].flag} Shipment ${index + 1} of ${order.shipments.length}`}</Text>
        <Badge testID={`shipment-status-${shipment.origin}`} label={statusLabel(shipment.status)} tone={shipment.status === 'cancelled' ? 'danger' : isFulfilled(shipment.status) ? 'success' : 'info'} />
      </Row>
      <Text variant="small" color="textMuted">{`${shipmentTitle(shipment.origin, shipment.destination)} · ${SHIPPING_METHOD_LABEL[shipment.method]}`}</Text>
      <Text variant="small" color="textMuted">{`Tracking ${shipment.trackingNumber} · est. arrival ${formatIsoRange(shipment.etaFrom, shipment.etaTo)}`}</Text>
      {shipment.routeType === 'international' && shipment.status !== 'cancelled' ? (
        <RouteProgress origin={shipment.origin} destination={shipment.destination} method={shipment.method} progress={shipmentProgress(shipment)} statusLabel={statusLabel(shipment.status)} />
      ) : null}
      {items.map((i) => (
        <Row key={i.key} gap="md">
          <ProductImage uri={i.image} requestWidth={t.sizes.thumbSm} width={t.sizes.thumbSm} height={t.sizes.thumbSm} radius="sm" />
          <View style={{ flex: 1 }}>
            <Text variant="small" numberOfLines={2}>{i.title}</Text>
            <Text variant="caption" color="textMuted">{`Qty ${i.quantity}${i.variantLabel ? ` · ${i.variantLabel}` : ''} · ${formatMoney(i.unitPrice, order.currency)}`}</Text>
          </View>
          {isFulfilled(shipment.status) && !i.reviewed ? <Button testID={`review-${i.productId}`} label="Review" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/review/[productId]', params: { productId: i.productId, orderId: order.id } })} /> : null}
          {i.reviewed ? <Badge label="Reviewed" tone="success" icon="checkmark" /> : null}
        </Row>
      ))}
      <Divider />
      <Timeline steps={steps} />
      <Text variant="caption" color="textMuted">{`Shipping ${shipment.fee === 0 ? 'free' : formatMoney(shipment.fee, order.currency)}${shipment.routeType === 'international' ? ` · est. duties & taxes ${formatMoney(shipment.duties, order.currency)}` : ' · no duties (local)'}`}</Text>
    </Card>
  );
}

export function OrderDetailScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const authed = useIsAuthenticated();
  const { data: order, isPending, isError, error, refetch, isRefetching } = useOrder(id);
  const cancel = useCancelOrder();
  const reorder = useReorder();
  const advance = useAdvanceOrder();
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!authed) return <Screen title="Order"><SignInPrompt redirect={`/order/${id}`} /></Screen>;
  if (isPending) return <Screen title="Order"><ListSkeleton /></Screen>;
  if (isError || !order) return <Screen title="Order"><ErrorState error={error} onRetry={() => refetch()} /></Screen>;

  return (
    <Screen title={order.number} subtitle={`Placed ${formatDateTime(order.createdAt)}`} scroll padded refreshing={isRefetching} onRefresh={() => refetch()} testID="order-screen">
      <Badge testID="order-headline" label={orderHeadline(order)} tone={order.cancelledAt ? 'danger' : 'info'} />
      {order.returnRequest ? <Notice tone="warning" icon="return-down-back-outline" title={`Return ${order.returnRequest.status}`} message={`${order.returnRequest.reason}. Refund amount ${formatMoney(order.returnRequest.refundAmount, order.currency)}.`} /> : null}
      {order.cancelledAt ? <Notice tone="danger" icon="close-circle-outline" title="Order cancelled" message={`${order.cancelReason ?? ''} Refunded to ${order.payment.label}.`} /> : null}
      {order.shipments.map((s, i) => <ShipmentCard key={s.id} order={order} shipment={s} index={i} />)}
      <Card gap="sm">
        <Text variant="h3">Delivery address</Text>
        <Text variant="bodyStrong">{`${COUNTRIES[order.address.country].flag} ${order.address.fullName}`}</Text>
        <Text variant="small" color="textMuted">{formatAddressLines(order.address).join('\n')}</Text>
      </Card>
      <Card gap="md">
        <Text variant="h3">Payment</Text>
        <Text variant="small" color="textMuted">{`${order.payment.label} · ${order.payment.detail} · ${order.payment.status}`}</Text>
        <PriceBreakdown currency={order.currency} {...order.totals} couponCode={order.couponCode} hasInternational={order.shipments.some((s) => s.routeType === 'international')} />
        <Text variant="caption" color="textMuted">{`Exchange rate locked at order time: £1 = GH₵${(order.fx.rateScaled / order.fx.scale).toFixed(2)}`}</Text>
      </Card>
      <Row gap="md" wrap>
        <Button testID="order-receipt" label="Receipt" icon="receipt-outline" variant="outline" onPress={() => router.push(`/order/receipt/${order.id}`)} />
        <Button testID="order-reorder" label="Reorder" icon="repeat-outline" variant="outline" loading={reorder.isPending} onPress={() => reorder.mutate(order.id, { onSuccess: () => router.push('/cart') })} />
        <Button label="Get help" icon="chatbubble-outline" variant="outline" onPress={() => router.push('/help/chat')} />
        {canReturnOrder(order) ? <Button testID="order-return" label="Return or refund" icon="return-down-back-outline" variant="secondary" onPress={() => router.push(`/order/return/${order.id}`)} /> : null}
        {canCancelOrder(order) ? <Button testID="order-cancel" label="Cancel order" icon="close-circle-outline" variant="danger" onPress={() => setConfirmCancel(true)} /> : null}
        {DEV_MENU_ENABLED && !order.cancelledAt ? <Button testID="order-advance" label="Dev: advance status" icon="play-forward-outline" variant="ghost" loading={advance.isPending} onPress={() => advance.mutate(order.id)} /> : null}
      </Row>
      <ConfirmDialog visible={confirmCancel} title="Cancel this order?" message={`${formatMoney(order.totals.total, order.currency)} will be refunded to your ${order.payment.label}.`} confirmLabel="Cancel order" cancelLabel="Keep order" destructive loading={cancel.isPending} icon="alert-circle-outline" onCancel={() => setConfirmCancel(false)} onConfirm={() => cancel.mutate({ id: order.id, reason: 'Changed my mind' }, { onSettled: () => setConfirmCancel(false) })} />
    </Screen>
  );
}

export function ReceiptScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, isPending, isError, error, refetch } = useOrder(id);
  if (isPending) return <Screen title="Receipt"><ListSkeleton /></Screen>;
  if (isError || !order) return <Screen title="Receipt"><ErrorState error={error} onRetry={() => refetch()} /></Screen>;
  const share = () => {
    const text = `SankoBridge receipt ${order.number}\n${order.items.map((i) => `${i.quantity} x ${i.title} - ${formatMoney(i.unitPrice * i.quantity, order.currency)}`).join('\n')}\nTotal ${formatMoney(order.totals.total, order.currency)}`;
    Share.share({ message: text }).catch(() => toast.info('Sharing isn’t available on this device'));
  };
  return (
    <Screen title="Receipt" subtitle={order.number} scroll padded testID="receipt-screen">
      <Card gap="md">
        <Text variant="h2">SankoBridge</Text>
        <Text variant="small" color="textMuted">{`Order ${order.number} · ${formatDateTime(order.createdAt)}`}</Text>
        <Text variant="small" color="textMuted">{`Billed to ${order.address.fullName} · ${order.payment.label} ${order.payment.detail}`}</Text>
        <Divider />
        {order.items.map((i) => (
          <Row key={i.key} gap="md" align="flex-start">
            <View style={{ flex: 1 }}>
              <Text variant="small">{`${i.quantity} × ${i.title}`}</Text>
              <Text variant="caption" color="textMuted">{`${COUNTRIES[i.origin].flag} From ${COUNTRIES[i.origin].shortName} · seller price ${formatMoney(i.originalUnitPrice.amount, i.originalUnitPrice.currency)}`}</Text>
            </View>
            <Text variant="smallStrong">{formatMoney(i.unitPrice * i.quantity, order.currency)}</Text>
          </Row>
        ))}
        <Divider />
        <PriceBreakdown currency={order.currency} {...order.totals} couponCode={order.couponCode} hasInternational={order.shipments.some((s) => s.routeType === 'international')} totalLabel="Total paid" />
        <Text variant="caption" color="textMuted">{`FX rate locked: £1 = GH₵${(order.fx.rateScaled / order.fx.scale).toFixed(2)}`}</Text>
      </Card>
      <Button testID="receipt-share" label="Share receipt" icon="share-outline" fullWidth onPress={share} style={{ marginTop: t.spacing.sm }} />
    </Screen>
  );
}

const REASONS = ['Item not as described', 'Arrived damaged', 'Wrong item sent', 'Wrong size or fit', 'Changed my mind'].map((r) => ({ value: r, label: r }));

export function ReturnScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useRequestReturn();
  const [photos, setPhotos] = useState<string[]>([]);
  const { control, handleSubmit } = useForm<ReturnForm>({ resolver: zodResolver(returnSchema), defaultValues: { reason: '', details: '' }, mode: 'onTouched' });
  const submit = handleSubmit((values) => request.mutate({ id, input: { ...values, photos } }, { onSuccess: () => goBack(`/order/${id}`) }));
  return (
    <Screen title="Return or refund" scroll padded keyboard testID="return-screen">
      <Notice tone="info" icon="information-circle-outline" message="Tell us what went wrong. Refunds go back to your original payment method once the return is approved." />
      <Controller control={control} name="reason" render={({ field, fieldState }) => <Select testID="return-reason" label="Reason" value={field.value} options={REASONS} onChange={field.onChange} error={fieldState.error?.message} placeholder="Choose a reason" />} />
      <FormInput control={control} name="details" label="What happened?" multiline placeholder="Describe the issue" />
      <PhotoPicker photos={photos} onChange={setPhotos} />
      <Button testID="return-submit" label="Submit return request" size="lg" fullWidth loading={request.isPending} onPress={submit} />
    </Screen>
  );
}

export function ReviewScreen() {
  const t = useTheme();
  const { productId, orderId } = useLocalSearchParams<{ productId: string; orderId?: string }>();
  const product = useProduct(productId);
  const create = useCreateReview();
  const [photos, setPhotos] = useState<string[]>([]);
  const { control, handleSubmit } = useForm<ReviewForm>({ resolver: zodResolver(reviewSchema), defaultValues: { rating: 0, title: '', body: '' }, mode: 'onTouched' });
  const submit = handleSubmit((values) => create.mutate({ productId, orderId, ...values, photos }, { onSuccess: () => goBack() }));
  return (
    <Screen title="Write a review" scroll padded keyboard testID="review-screen">
      {product.data ? (
        <Row gap="md">
          <ProductImage uri={product.data.product.images[0]} requestWidth={t.sizes.thumb} width={t.sizes.thumb} height={t.sizes.thumb} radius="md" />
          <Text variant="bodyStrong" flex={1} numberOfLines={3}>{product.data.product.title}</Text>
        </Row>
      ) : null}
      {create.isError ? <Notice tone="danger" icon="alert-circle-outline" message={errorMessage(create.error)} /> : null}
      <Controller control={control} name="rating" render={({ field, fieldState }) => (
        <View style={{ gap: t.spacing.xs }}>
          <Text variant="smallStrong" color="textMuted">Your rating</Text>
          <RatingInput value={field.value} onChange={field.onChange} />
          {fieldState.error ? <Text variant="caption" color="danger">{fieldState.error.message}</Text> : null}
        </View>
      )} />
      <FormInput control={control} name="title" label="Title" placeholder="Sum it up in a few words" />
      <FormInput control={control} name="body" label="Review" multiline placeholder="What did you like or dislike?" />
      <PhotoPicker photos={photos} onChange={setPhotos} />
      <Button testID="review-submit" label="Post review" size="lg" fullWidth loading={create.isPending} onPress={submit} />
    </Screen>
  );
}
