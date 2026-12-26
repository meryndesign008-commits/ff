import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { PriceBreakdown } from '@/components/PriceBreakdown';
import { Badge, Button, Card, Divider, EmptyState, ErrorState, FormInput, Icon, ListSkeleton, Modal, Notice, OptionRow, ProductImage, Row, Screen, SwitchRow, Text } from '@/components/ui';
import { COUNTRIES, PAYMENT_META } from '@/config/countries';
import { qk } from '@/hooks/queryClient';
import { useAddPaymentMethod, useAddresses, usePaymentMethods } from '@/hooks/useAccount';
import { useCart, useCartQuote } from '@/hooks/useCart';
import { usePlaceOrder } from '@/hooks/useOrders';
import { errorMessage, isApiError } from '@/services/api';
import { useAuthStore, useIsAuthenticated } from '@/store/authStore';
import { useCheckoutStore } from '@/store/checkoutStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { PaymentMethodType, PaymentSelection, PlaceOrderInput } from '@/types';
import { formatAddressLines, formatDaysRange, formatEtaRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { formatFxRate, formatMoney } from '@/utils/money';
import { shipmentTitle, type CartQuote } from '@/utils/pricing';
import { cardSchema, momoSchema, normaliseGhPhone, type CardForm, type MomoForm } from '@/utils/validation';

const STEPS = ['Address', 'Delivery', 'Payment', 'Review'] as const;

function Stepper({ step, onJump }: { step: number; onJump: (index: number) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md, gap: t.spacing.xs }}>
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <Pressable
            key={label}
            testID={`checkout-step-${i}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: current, disabled: i > step }}
            accessibilityLabel={`Step ${i + 1} of ${STEPS.length}: ${label}${done ? ', completed' : current ? ', current' : ''}`}
            disabled={i >= step}
            onPress={() => onJump(i)}
            style={{ flex: 1, gap: t.spacing.xs, minHeight: t.sizes.touch, justifyContent: 'flex-end' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
              <Icon name={done ? 'checkmark-circle' : current ? 'ellipse' : 'ellipse-outline'} size="xs" color={done || current ? 'primary' : 'textMuted'} />
              <Text variant={current ? 'smallStrong' : 'caption'} color={done || current ? 'text' : 'textMuted'} numberOfLines={1}>{label}</Text>
            </View>
            <View style={{ height: t.sizes.routeTrack, borderRadius: t.radius.pill, backgroundColor: done || current ? t.colors.primary : t.colors.border }} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Blocking progress dialog. Mobile Money shows the "approve on your phone" wait state. */
export function PaymentProgressModal({ visible, payment }: { visible: boolean; payment?: PaymentSelection }) {
  const t = useTheme();
  const kind = payment ? PAYMENT_META[payment.type].kind : 'card';
  return (
    <Modal visible={visible} dismissable={false} testID="payment-progress">
      <View style={{ alignItems: 'center', gap: t.spacing.md }} accessibilityLiveRegion="polite">
        <Icon name={kind === 'momo' ? 'phone-portrait-outline' : 'lock-closed-outline'} size="hero" color="primary" />
        <Text variant="h2" align="center">{kind === 'momo' ? 'Approve on your phone' : 'Processing payment'}</Text>
        <Text color="textMuted" align="center">
          {kind === 'momo'
            ? `We’ve sent a ${payment?.label ?? 'Mobile Money'} prompt to ${payment?.detail ?? 'your phone'}. Enter your PIN to approve. Don’t close this screen.`
            : `Confirming with ${payment?.label ?? 'your provider'}. This only takes a moment.`}
        </Text>
        <ActivityIndicator color={t.colors.primary} size="large" accessibilityLabel="Waiting for payment" />
        <Text variant="caption" color="textMuted" align="center">You won’t be charged twice - this request has a unique reference.</Text>
      </View>
    </Modal>
  );
}

function ShipmentCards({ quote, editable }: { quote: CartQuote; editable: boolean }) {
  const t = useTheme();
  const setMethod = useCheckoutStore((s) => s.setMethod);
  return (
    <>
      {quote.shipments.map((s, index) => (
        <Card key={s.origin} gap="md" testID={`checkout-shipment-${s.origin}`}>
          <Row gap="sm" wrap>
            <Text variant="h3" style={{ flexShrink: 1 }}>{`Shipment ${index + 1} of ${quote.shipments.length}`}</Text>
            <Badge label={s.routeType === 'local' ? 'Local' : 'International'} tone={s.routeType === 'local' ? 'success' : 'info'} icon={s.routeType === 'local' ? 'bicycle-outline' : 'airplane-outline'} />
          </Row>
          <Text variant="small" color="textMuted">{`${COUNTRIES[s.origin].flag} ${shipmentTitle(s.origin, s.destination)} → ${COUNTRIES[s.destination].flag} ${COUNTRIES[s.destination].name}`}</Text>
          {s.lines.map((l) => (
            <Row key={l.key} gap="md">
              <ProductImage uri={l.image} requestWidth={t.sizes.thumbSm} width={t.sizes.thumbSm} height={t.sizes.thumbSm} radius="sm" />
              <View style={{ flex: 1 }}>
                <Text variant="small" numberOfLines={2}>{l.title}</Text>
                <Text variant="caption" color="textMuted">{`Qty ${l.quantity}${l.variantLabel ? ` · ${l.variantLabel}` : ''}`}</Text>
              </View>
              <Text variant="smallStrong">{formatMoney(l.lineTotal, quote.currency)}</Text>
            </Row>
          ))}
          <Divider />
          {editable ? (
            s.options.map((o) => (
              <OptionRow
                key={o.method}
                testID={`method-${s.origin}-${o.method}`}
                icon={o.method === 'air' ? 'airplane-outline' : o.method === 'sea' ? 'boat-outline' : o.method === 'pickup' ? 'storefront-outline' : 'bicycle-outline'}
                label={o.label}
                hint={`${o.description}. Arrives ${formatEtaRange(o.etaMinDays, o.etaMaxDays)} (${formatDaysRange(o.etaMinDays, o.etaMaxDays)})`}
                trailing={o.fee === 0 ? 'Free' : formatMoney(o.fee, quote.currency)}
                selected={s.method === o.method}
                onPress={() => setMethod(s.origin, o.method)}
              />
            ))
          ) : (
            <Row gap="md" align="flex-start">
              <Icon name={s.method === 'air' ? 'airplane-outline' : s.method === 'sea' ? 'boat-outline' : s.method === 'pickup' ? 'storefront-outline' : 'bicycle-outline'} color="textMuted" />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{s.selectedOption.label}</Text>
                <Text variant="small" color="textMuted">{`Arrives ${formatEtaRange(s.selectedOption.etaMinDays, s.selectedOption.etaMaxDays)}`}</Text>
              </View>
              <Text variant="bodyStrong">{s.fee === 0 ? 'Free' : formatMoney(s.fee, quote.currency)}</Text>
            </Row>
          )}
          <Row gap="md">
            <Icon name="shield-checkmark-outline" color={s.routeType === 'local' ? 'success' : 'textMuted'} />
            <Text variant="small" color={s.routeType === 'local' ? 'success' : 'textMuted'} flex={1}>
              {s.routeType === 'local' ? 'Local shipment - no customs or duties' : 'Estimated duties & taxes'}
            </Text>
            {s.routeType === 'international' ? <Text variant="smallStrong" testID={`duties-${s.origin}`}>{formatMoney(s.duties, quote.currency)}</Text> : null}
          </Row>
        </Card>
      ))}
    </>
  );
}

type PaymentChoice = { kind: 'saved'; id: string } | { kind: 'new'; type: PaymentMethodType };

const formatCardNumber = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export default function CheckoutScreen() {
  const t = useTheme();
  const queryClient = useQueryClient();
  const authed = useIsAuthenticated();
  const user = useAuthStore((s) => s.user);
  const cart = useCart();
  const quote = useCartQuote();
  const addresses = useAddresses();
  const savedMethods = usePaymentMethods();
  const addMethod = useAddPaymentMethod();
  const place = usePlaceOrder();

  const deliveryCountry = useSettingsStore((s) => s.deliveryCountry);
  const addressId = useSettingsStore((s) => s.deliveryAddressId);
  const setDelivery = useSettingsStore((s) => s.setDelivery);
  const payment = useCheckoutStore((s) => s.payment);
  const setPayment = useCheckoutStore((s) => s.setPayment);
  const idempotencyKey = useCheckoutStore((s) => s.idempotencyKey);
  const setFailure = useCheckoutStore((s) => s.setFailure);
  const resetCheckout = useCheckoutStore((s) => s.reset);

  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<PaymentChoice | undefined>(undefined);
  const [saveNew, setSaveNew] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const momoForm = useForm<MomoForm>({ resolver: zodResolver(momoSchema), defaultValues: { phone: user?.phone.startsWith('+233') ? user.phone : '' }, mode: 'onTouched' });
  const cardForm = useForm<CardForm>({ resolver: zodResolver(cardSchema), defaultValues: { holder: user?.name ?? '', number: '', expiry: '', cvv: '' }, mode: 'onTouched' });

  const address = addresses.data?.find((a) => a.id === addressId);
  const allowedTypes = COUNTRIES[deliveryCountry].paymentMethods;
  const countryMethods = useMemo(() => (savedMethods.data ?? []).filter((m) => m.country === deliveryCountry), [savedMethods.data, deliveryCountry]);

  // Default to the saved address for the current delivery country.
  useEffect(() => {
    if (!addresses.data || address) return;
    const inCountry = addresses.data.filter((a) => a.country === deliveryCountry);
    const preferred = inCountry.find((a) => a.isDefault) ?? inCountry[0];
    if (preferred) setDelivery(preferred.country, preferred.id);
  }, [addresses.data, address, deliveryCountry, setDelivery]);

  // Payment options depend on the delivery country; drop a choice that no longer applies.
  useEffect(() => {
    if (payment && !allowedTypes.includes(payment.type)) setPayment(undefined);
    setChoice((current) => {
      if (current?.kind === 'saved' && countryMethods.some((m) => m.id === current.id)) return current;
      if (current?.kind === 'new' && allowedTypes.includes(current.type)) return current;
      const preferred = countryMethods.find((m) => m.isDefault) ?? countryMethods[0];
      return preferred ? { kind: 'saved', id: preferred.id } : undefined;
    });
  }, [allowedTypes, countryMethods, payment, setPayment]);

  if (!authed) return <Redirect href={{ pathname: '/login', params: { redirect: '/checkout' } }} />;
  if (cart.isPending || addresses.isPending) return <Screen title="Checkout"><ListSkeleton /></Screen>;
  if ((cart.isError && !cart.data) || (addresses.isError && !addresses.data)) {
    return <Screen title="Checkout"><ErrorState error={cart.error ?? addresses.error} onRetry={() => { void cart.refetch(); void addresses.refetch(); }} /></Screen>;
  }
  if (!quote.shipments.length && !quote.restrictedLines.length && !place.isPending) {
    return <Screen title="Checkout"><EmptyState icon="bag-outline" title="Nothing to check out" message="Select at least one item in your cart." actionLabel="Back to cart" onAction={() => router.dismissTo('/cart')} /></Screen>;
  }

  const confirmPayment = async (): Promise<boolean> => {
    if (!choice) {
      toast.warning('Choose how you would like to pay');
      return false;
    }
    if (choice.kind === 'saved') {
      const m = countryMethods.find((x) => x.id === choice.id);
      if (!m) return false;
      setPayment({ type: m.type, label: m.label, detail: m.detail, savedMethodId: m.id });
      return true;
    }
    const meta = PAYMENT_META[choice.type];
    let selection: PaymentSelection | undefined;
    if (meta.kind === 'momo') {
      if (!(await momoForm.trigger())) return false;
      const phone = normaliseGhPhone(momoForm.getValues('phone'));
      selection = { type: choice.type, label: meta.label, detail: `••• ••• ${phone.slice(-4)}` };
    } else if (meta.kind === 'card') {
      if (!(await cardForm.trigger())) return false;
      // Only the brand and last four digits leave this form. The PAN and CVV are discarded.
      const digits = cardForm.getValues('number').replace(/\s/g, '');
      selection = { type: 'card', label: digits.startsWith('4') ? 'Visa' : digits.startsWith('5') ? 'Mastercard' : 'Card', detail: `•••• ${digits.slice(-4)}` };
      cardForm.reset({ holder: cardForm.getValues('holder'), number: '', expiry: '', cvv: '' });
    } else {
      selection = { type: choice.type, label: meta.label, detail: choice.type === 'paypal' ? (user?.email ?? 'PayPal account') : 'Confirm on this device' };
    }
    if (saveNew && meta.kind !== 'wallet') addMethod.mutate({ type: selection.type, label: selection.label, detail: selection.detail, country: deliveryCountry });
    setPayment(selection);
    return true;
  };

  const placeOrder = () => {
    if (place.isPending || !address || !payment) return;
    const input: PlaceOrderInput = {
      idempotencyKey,
      addressId: address.id,
      currency: quote.currency,
      methods: Object.fromEntries(quote.shipments.map((s) => [s.origin, s.method])),
      payment,
      expectedTotal: quote.total,
    };
    place.mutate(input, {
      onSuccess: (order) => {
        haptics.success();
        resetCheckout();
        router.replace({ pathname: '/checkout/result', params: { orderId: order.id } });
      },
      onError: (error) => {
        if (isApiError(error) && error.code === 'PAYMENT_FAILED') {
          setFailure(input, error.message);
          router.push('/checkout/result');
          return;
        }
        toast.error(errorMessage(error));
        void queryClient.invalidateQueries({ queryKey: qk.cart });
        void queryClient.invalidateQueries({ queryKey: ['catalog'] });
      },
    });
  };

  const next = async () => {
    if (step === 0 && !address) return toast.warning('Choose or add a delivery address');
    if (step === 2 && !(await confirmPayment())) return undefined;
    if (step < 3) return setStep(step + 1);
    return placeOrder();
  };

  const blocked = !quote.canCheckout;
  const continueDisabled = blocked || (step === 0 && !address) || (step === 3 && (!accepted || !payment));
  const hasInternational = quote.shipments.some((s) => s.routeType === 'international');

  return (
    <Screen
      testID="checkout-screen"
      title="Checkout"
      subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
      onBack={() => (step > 0 ? setStep(step - 1) : router.back())}
      scroll
      keyboard
      footer={
        <Row gap="md">
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="textMuted">Total</Text>
            <Text variant="h2" testID="checkout-total">{formatMoney(quote.total, quote.currency)}</Text>
          </View>
          <Button
            testID="checkout-continue"
            label={step === 3 ? `Pay ${formatMoney(quote.total, quote.currency)}` : 'Continue'}
            iconRight={step === 3 ? 'lock-closed' : 'arrow-forward'}
            size="lg"
            disabled={continueDisabled}
            loading={place.isPending}
            onPress={next}
          />
        </Row>
      }
    >
      <Stepper step={step} onJump={setStep} />
      <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.lg }}>
        {blocked ? (
          <Notice tone="danger" icon="alert-circle-outline" title="You can’t check out yet">
            {quote.blockers.map((b) => <Text key={b} variant="small" color="danger" testID="checkout-blocker">{b}</Text>)}
            <Button label="Review cart" variant="outline" size="sm" onPress={() => router.dismissTo('/cart')} style={{ marginTop: t.spacing.sm }} />
          </Notice>
        ) : null}

        {step === 0 ? (
          <>
            <Text variant="h2">Where should we deliver?</Text>
            <Notice tone="info" icon="information-circle-outline" message="Choosing an address in a different country instantly recalculates shipping, duties and which items can be delivered." />
            {(addresses.data ?? []).length === 0 ? <Text color="textMuted">You have no saved addresses yet.</Text> : null}
            {(addresses.data ?? []).map((a) => (
              <OptionRow
                key={a.id}
                testID={`checkout-address-${a.id}`}
                leading={COUNTRIES[a.country].flag}
                label={`${a.label} · ${a.fullName}`}
                hint={`${formatAddressLines(a).slice(0, 3).join(', ')} · ${a.phone}`}
                selected={a.id === addressId}
                onPress={() => {
                  if (a.country !== deliveryCountry) toast.info(`Delivering to ${COUNTRIES[a.country].name} - shipping and duties updated`);
                  setDelivery(a.country, a.id);
                }}
              />
            ))}
            <Button testID="checkout-add-address" label="Add a new address" icon="add" variant="outline" fullWidth onPress={() => router.push({ pathname: '/account/address-form', params: { country: deliveryCountry, select: '1' } })} />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Text variant="h2">{quote.shipments.length > 1 ? 'Choose delivery for each shipment' : 'Choose a delivery method'}</Text>
            {quote.shipments.length > 1 ? <Notice tone="info" icon="git-branch-outline" message="Your items ship from two countries, so they travel as separate shipments with their own tracking." /> : null}
            <ShipmentCards quote={quote} editable />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text variant="h2">How would you like to pay?</Text>
            <Text variant="small" color="textMuted">{`Payment options for delivery to ${COUNTRIES[deliveryCountry].name}. This is a simulated checkout - no money moves.`}</Text>
            {savedMethods.isPending ? <ActivityIndicator color={t.colors.primary} /> : null}
            {countryMethods.length ? <Text variant="overline" color="textMuted">SAVED</Text> : null}
            {countryMethods.map((m) => (
              <OptionRow key={m.id} testID={`pay-saved-${m.id}`} icon={PAYMENT_META[m.type].icon} label={m.label} hint={m.detail} selected={choice?.kind === 'saved' && choice.id === m.id} onPress={() => setChoice({ kind: 'saved', id: m.id })} />
            ))}
            <Text variant="overline" color="textMuted">{countryMethods.length ? 'OR USE ANOTHER METHOD' : 'PAYMENT METHODS'}</Text>
            {allowedTypes.map((type) => {
              const meta = PAYMENT_META[type];
              const selected = choice?.kind === 'new' && choice.type === type;
              return (
                <View key={type} style={{ gap: t.spacing.md }}>
                  <OptionRow testID={`pay-new-${type}`} icon={meta.icon} label={meta.label} hint={meta.hint} selected={selected} onPress={() => setChoice({ kind: 'new', type })} />
                  {selected && meta.kind === 'momo' ? (
                    <Card gap="md">
                      <FormInput control={momoForm.control} name="phone" label={`${meta.label} number`} icon="call-outline" keyboardType="phone-pad" placeholder={COUNTRIES.GH.phonePlaceholder} helper="You’ll get a prompt on this number to approve the payment." />
                      <SwitchRow title="Save this wallet" subtitle="Only the last four digits are stored" value={saveNew} onChange={setSaveNew} />
                    </Card>
                  ) : null}
                  {selected && meta.kind === 'card' ? (
                    <Card gap="md">
                      <FormInput control={cardForm.control} name="holder" label="Name on card" autoCapitalize="words" autoComplete="cc-name" />
                      <FormInput control={cardForm.control} name="number" label="Card number" icon="card-outline" keyboardType="number-pad" autoComplete="cc-number" placeholder="4242 4242 4242 4242" format={formatCardNumber} maxLength={19} />
                      <Row gap="md" align="flex-start">
                        <View style={{ flex: 1 }}><FormInput control={cardForm.control} name="expiry" label="Expiry" keyboardType="number-pad" placeholder="MM/YY" format={formatExpiry} maxLength={5} autoComplete="cc-exp" /></View>
                        <View style={{ flex: 1 }}><FormInput control={cardForm.control} name="cvv" label="CVV" keyboardType="number-pad" placeholder="123" maxLength={4} secureTextEntry autoComplete="cc-csc" /></View>
                      </Row>
                      <SwitchRow title="Save this card" subtitle="We keep the brand and last four digits only - never the full number or CVV" value={saveNew} onChange={setSaveNew} />
                    </Card>
                  ) : null}
                </View>
              );
            })}
          </>
        ) : null}

        {step === 3 && address ? (
          <>
            <Text variant="h2">Review your order</Text>
            <Card gap="sm" testID="review-address">
              <Row gap="sm">
                <Icon name="location-outline" color="primary" />
                <Text variant="h3" flex={1}>Deliver to</Text>
                <Button label="Change" variant="ghost" size="sm" onPress={() => setStep(0)} />
              </Row>
              <Text variant="bodyStrong">{`${COUNTRIES[address.country].flag} ${address.fullName} · ${address.label}`}</Text>
              <Text variant="small" color="textMuted">{formatAddressLines(address).join('\n')}</Text>
              <Text variant="small" color="textMuted">{address.phone}</Text>
            </Card>
            <ShipmentCards quote={quote} editable={false} />
            <Card gap="sm" testID="review-payment">
              <Row gap="sm">
                <Icon name="wallet-outline" color="primary" />
                <Text variant="h3" flex={1}>Payment</Text>
                <Button label="Change" variant="ghost" size="sm" onPress={() => setStep(2)} />
              </Row>
              {payment ? <Text variant="bodyStrong">{`${payment.label} · ${payment.detail}`}</Text> : <Text color="danger">Choose a payment method</Text>}
            </Card>
            <Card gap="md">
              <PriceBreakdown
                currency={quote.currency}
                subtotal={quote.subtotal}
                discount={quote.discount}
                shipping={quote.shipping}
                duties={quote.duties}
                total={quote.total}
                itemCount={quote.itemCount}
                couponCode={quote.coupon.state === 'applied' ? quote.coupon.coupon.code : undefined}
                hasInternational={hasInternational}
                totalLabel="Total to pay"
              />
              <Text variant="caption" color="textMuted">{`Exchange rate ${formatFxRate()} is locked into your order when you pay.`}</Text>
            </Card>
            <Pressable
              testID="accept-terms"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted }}
              accessibilityLabel="I agree to the Terms of Sale and Returns Policy"
              onPress={() => setAccepted((v) => !v)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: t.sizes.touch }}
            >
              <Icon name={accepted ? 'checkbox' : 'square-outline'} size="lg" color={accepted ? 'primary' : 'textMuted'} />
              <Text variant="small" flex={1}>
                I agree to the{' '}
                <Text variant="smallStrong" color="primary" onPress={() => router.push('/legal/terms')}>Terms of Sale</Text>
                {' '}and{' '}
                <Text variant="smallStrong" color="primary" onPress={() => router.push('/legal/returns')}>Returns Policy</Text>
                {hasInternational ? ', and understand duties are an estimate.' : '.'}
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>
      <PaymentProgressModal visible={place.isPending} payment={payment} />
    </Screen>
  );
}
