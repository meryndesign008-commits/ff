import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Badge, Button, Card, ErrorState, Icon, ListSkeleton, Notice, Row, Screen, Text } from '@/components/ui';
import { COUNTRIES } from '@/config/countries';
import { useOrder, usePlaceOrder } from '@/hooks/useOrders';
import { errorMessage, isApiError } from '@/services/api';
import { useCheckoutStore } from '@/store/checkoutStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import { formatIsoRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { formatMoney } from '@/utils/money';
import { shipmentTitle } from '@/utils/pricing';
import { SHIPPING_METHOD_LABEL } from '@/utils/shipping';

import { PaymentProgressModal } from './CheckoutScreen';

function leaveCheckout(then?: string) {
  router.dismissTo('/(tabs)');
  if (then) router.push(then);
}

function Success({ orderId }: { orderId: string }) {
  const t = useTheme();
  const { data: order, isPending, isError, error, refetch } = useOrder(orderId);
  if (isPending) return <ListSkeleton rows={3} />;
  if (isError || !order) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <View style={{ padding: t.spacing.xxl, gap: t.spacing.lg }} testID="order-success">
      <Animated.View entering={ZoomIn.duration(t.motion.slow)} style={{ alignItems: 'center', gap: t.spacing.md }}>
        <View style={{ width: t.sizes.thumbLg, height: t.sizes.thumbLg, borderRadius: t.radius.pill, backgroundColor: t.colors.successSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="checkmark-circle" size="hero" color="success" />
        </View>
        <Text variant="display" align="center">Medaase! Order placed</Text>
        <Text color="textMuted" align="center">{`We’ve sent a confirmation to your notifications. ${formatMoney(order.totals.total, order.currency)} paid with ${order.payment.label}.`}</Text>
      </Animated.View>
      <Card gap="sm">
        <Text variant="overline" color="textMuted">ORDER NUMBER</Text>
        <Text variant="h1" testID="order-number" selectable>{order.number}</Text>
      </Card>
      {order.shipments.map((s, i) => (
        <Card key={s.id} gap="xs" testID={`result-shipment-${s.origin}`}>
          <Row gap="sm" wrap>
            <Text variant="h3" style={{ flexShrink: 1 }}>{`${COUNTRIES[s.origin].flag} Shipment ${i + 1} of ${order.shipments.length}`}</Text>
            <Badge label={s.routeType === 'local' ? 'Local' : 'International'} tone={s.routeType === 'local' ? 'success' : 'info'} />
          </Row>
          <Text variant="small" color="textMuted">{shipmentTitle(s.origin, s.destination)}</Text>
          <Text variant="small" color="textMuted">{`${SHIPPING_METHOD_LABEL[s.method]} · arrives ${formatIsoRange(s.etaFrom, s.etaTo)}`}</Text>
          <Text variant="caption" color="textMuted">{`Tracking ${s.trackingNumber}`}</Text>
        </Card>
      ))}
      <Button testID="track-order" label="Track order" icon="navigate-outline" size="lg" fullWidth onPress={() => leaveCheckout(`/order/${order.id}`)} />
      <Button testID="continue-shopping" label="Continue shopping" variant="outline" fullWidth onPress={() => leaveCheckout()} />
    </View>
  );
}

function Failure() {
  const t = useTheme();
  const failedInput = useCheckoutStore((s) => s.failedInput);
  const message = useCheckoutStore((s) => s.failureMessage);
  const setFailure = useCheckoutStore((s) => s.setFailure);
  const resetCheckout = useCheckoutStore((s) => s.reset);
  const place = usePlaceOrder();

  if (!failedInput) {
    return (
      <View style={{ padding: t.spacing.xxl, gap: t.spacing.lg }}>
        <Notice tone="info" icon="information-circle-outline" title="No checkout in progress" message="Head back to your cart to start again." />
        <Button label="Go to cart" fullWidth onPress={() => leaveCheckout('/cart')} />
      </View>
    );
  }

  // Retrying resubmits the SAME request with the SAME idempotency key, so only one order can ever exist.
  const retry = () => {
    if (place.isPending) return;
    place.mutate(failedInput, {
      onSuccess: (order) => {
        haptics.success();
        resetCheckout();
        router.setParams({ orderId: order.id });
      },
      onError: (error) => {
        if (isApiError(error) && error.code === 'PAYMENT_FAILED') {
          setFailure(failedInput, error.message);
          haptics.error();
        } else {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  return (
    <View style={{ padding: t.spacing.xxl, gap: t.spacing.lg }} testID="order-failure">
      <View style={{ alignItems: 'center', gap: t.spacing.md }}>
        <View style={{ width: t.sizes.thumbLg, height: t.sizes.thumbLg, borderRadius: t.radius.pill, backgroundColor: t.colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close-circle" size="hero" color="danger" />
        </View>
        <Text variant="display" align="center">Payment didn’t go through</Text>
        <Text color="textMuted" align="center" testID="failure-message">{message ?? 'Your payment could not be completed.'}</Text>
      </View>
      <Notice tone="info" icon="shield-checkmark-outline" title="No order was created" message={`Your cart is saved. Trying again reuses the same payment reference, so you can’t be charged twice. Amount: ${formatMoney(failedInput.expectedTotal, failedInput.currency)} with ${failedInput.payment.label}.`} />
      <Button testID="retry-payment" label="Try again" icon="refresh" size="lg" fullWidth loading={place.isPending} onPress={retry} />
      <Button testID="change-payment" label="Change payment method" variant="outline" fullWidth disabled={place.isPending} onPress={() => router.back()} />
      <Button label="Back to cart" variant="ghost" fullWidth disabled={place.isPending} onPress={() => leaveCheckout('/cart')} />
      <PaymentProgressModal visible={place.isPending} payment={failedInput.payment} />
    </View>
  );
}

/** Step 5 of checkout: the order number, or a failure with retry. */
export default function ResultScreen() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  return (
    <Screen title={orderId ? 'Order confirmed' : 'Payment failed'} back={!orderId} scroll testID="result-screen">
      {orderId ? <Success orderId={orderId} /> : <Failure />}
    </Screen>
  );
}
