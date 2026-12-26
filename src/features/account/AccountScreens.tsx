import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { ChatThread } from '@/components/ChatThread';
import { Avatar, Badge, Button, Card, ConfirmDialog, Divider, EmptyState, ErrorState, FormInput, Input, ListRow, ListSkeleton, Notice, OptionRow, ProductImage, Rating, Row, Screen, Segmented, Select, SwitchRow, Text, goBack } from '@/components/ui';
import { commerceConfig, DEMO_CREDENTIALS, DEV_MENU_ENABLED } from '@/config/commerce';
import { COUNTRIES, COUNTRY_CODES, CURRENCIES, GH_REGIONS, PAYMENT_META } from '@/config/countries';
import { useAddresses, useCoupons, useFaqs, useMyReviews, usePaymentMethods, useRemoveAddress, useRemovePaymentMethod, useResetDemoData, useSaveAddress, useSendSupportMessage, useSetDefaultPaymentMethod, useSupportThread } from '@/hooks/useAccount';
import { useDeleteAccount, useLogout, useUpdateProfile } from '@/hooks/useAuth';
import { useApplyCoupon, useWishlist } from '@/hooks/useCart';
import { useAdvanceOrder, useOrders } from '@/hooks/useOrders';
import { errorMessage } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useDevStore } from '@/store/devStore';
import { useCurrency, useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { AddressInput, CountryCode, CurrencyCode, ThemeMode } from '@/types';
import { formatAddressLines, formatDate, formatDaysRange } from '@/utils/format';
import { formatFxRate, formatMoney } from '@/utils/money';
import { orderGroup, orderHeadline } from '@/utils/orderStatus';
import { ghAddressSchema, profileSchema, ukAddressSchema, type GhAddressForm, type ProfileForm, type UkAddressForm } from '@/utils/validation';

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm }}>
      <Text variant="overline" color="textMuted" style={{ paddingHorizontal: t.spacing.lg }}>{title.toUpperCase()}</Text>
      <Card p="none" mx="lg" hidden>{children}</Card>
    </View>
  );
}

function NeedsAuth({ title, redirect }: { title: string; redirect: string }) {
  return <Screen title={title}><EmptyState icon="person-circle-outline" title="Sign in to continue" actionLabel="Sign in" onAction={() => router.push({ pathname: '/login', params: { redirect } })} /></Screen>;
}

export function AccountScreen() {
  const t = useTheme();
  const user = useAuthStore((s) => s.user);
  const currency = useCurrency();
  const country = useSettingsStore((s) => s.shoppingCountry);
  const wishlist = useWishlist();
  const logout = useLogout();
  return (
    <Screen title="Account" back={false} scroll bottomInset={false} testID="account-screen">
      <View style={{ gap: t.spacing.xl }}>
        <Card mx="lg" row align="center" gap="md">
          <Avatar name={user?.name ?? 'Guest'} size="lg" />
          <View style={{ flex: 1, gap: t.spacing.xxs }}>
            <Text variant="h2" testID="account-name">{user?.name ?? 'Guest shopper'}</Text>
            <Text variant="small" color="textMuted">{user?.email ?? 'Sign in to check out and track orders'}</Text>
          </View>
          {!user ? <Button testID="account-signin" label="Sign in" size="sm" onPress={() => router.push('/login')} /> : null}
        </Card>
        <Group title="Shopping">
          <ListRow testID="row-wishlist" icon="heart-outline" title="Wishlist" value={wishlist.data?.length ? String(wishlist.data.length) : undefined} onPress={() => router.push('/wishlist')} />
          <ListRow testID="row-coupons" icon="pricetag-outline" title="Coupons" onPress={() => router.push('/account/coupons')} />
          <ListRow testID="row-reviews" icon="star-outline" title="My reviews" onPress={() => router.push('/account/reviews')} />
          <ListRow icon="notifications-outline" title="Notifications" onPress={() => router.push('/notifications')} />
        </Group>
        <Group title="Account">
          <ListRow testID="row-profile" icon="person-outline" title="Edit profile" onPress={() => router.push('/account/profile')} />
          <ListRow testID="row-addresses" icon="location-outline" title="Addresses" onPress={() => router.push('/account/addresses')} />
          <ListRow testID="row-payments" icon="card-outline" title="Payment methods" onPress={() => router.push('/account/payment-methods')} />
          <ListRow testID="row-settings" icon="settings-outline" title="Settings" value={`${COUNTRIES[country].flag} ${CURRENCIES[currency].code}`} onPress={() => router.push('/account/settings')} />
        </Group>
        <Group title="Help">
          <ListRow testID="row-help" icon="help-circle-outline" title="Help centre" onPress={() => router.push('/help')} />
          <ListRow icon="chatbubbles-outline" title="Chat with support" onPress={() => router.push('/help/chat')} />
          <ListRow icon="airplane-outline" title="Shipping & customs guide" onPress={() => router.push('/help/shipping-guide')} />
          <ListRow icon="document-text-outline" title="Terms" onPress={() => router.push('/legal/terms')} />
          <ListRow icon="lock-closed-outline" title="Privacy" onPress={() => router.push('/legal/privacy')} />
          <ListRow icon="return-down-back-outline" title="Returns policy" onPress={() => router.push('/legal/returns')} />
        </Group>
        {DEV_MENU_ENABLED ? <Group title="Developer"><ListRow testID="row-dev" icon="construct-outline" title="Dev menu" subtitle="Reset data, simulate errors, advance orders" onPress={() => router.push('/dev-menu')} /></Group> : null}
        {user ? <Button testID="logout" label="Sign out" icon="log-out-outline" variant="outline" loading={logout.isPending} onPress={() => logout.mutate()} style={{ alignSelf: 'center' }} /> : null}
      </View>
    </Screen>
  );
}

export function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const update = useUpdateProfile();
  const { control, handleSubmit } = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '' }, mode: 'onTouched' });
  if (!user) return <NeedsAuth title="Edit profile" redirect="/account/profile" />;
  return (
    <Screen title="Edit profile" scroll padded keyboard testID="profile-screen">
      {update.isError ? <Notice tone="danger" icon="alert-circle-outline" message={errorMessage(update.error)} /> : null}
      <FormInput control={control} name="name" label="Full name" icon="person-outline" autoCapitalize="words" />
      <FormInput control={control} name="email" label="Email" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" />
      <FormInput control={control} name="phone" label="Phone" icon="call-outline" keyboardType="phone-pad" />
      <Button testID="profile-save" label="Save changes" size="lg" fullWidth loading={update.isPending} onPress={handleSubmit((v) => update.mutate(v, { onSuccess: () => goBack() }))} />
    </Screen>
  );
}

export function AddressesScreen() {
  const user = useAuthStore((s) => s.user);
  const { data, isPending, isError, error, refetch } = useAddresses();
  const remove = useRemoveAddress();
  const [toDelete, setToDelete] = useState<string | undefined>(undefined);
  if (!user) return <NeedsAuth title="Addresses" redirect="/account/addresses" />;
  return (
    <Screen title="Addresses" scroll padded testID="addresses-screen" footer={<Button testID="address-add" label="Add address" icon="add" fullWidth onPress={() => router.push('/account/address-form')} />}>
      {isPending ? <ListSkeleton rows={3} /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : !data?.length ? (
        <EmptyState icon="location-outline" title="No saved addresses" message="Add a Ghana or UK address to check out faster." />
      ) : data.map((a) => (
        <Card key={a.id} gap="sm" testID={`address-${a.id}`}>
          <Row gap="sm">
            <Text variant="h3" flex={1}>{`${COUNTRIES[a.country].flag} ${a.label}`}</Text>
            {a.isDefault ? <Badge label="Default" tone="secondary" icon="checkmark" /> : null}
          </Row>
          <Text variant="bodyStrong">{a.fullName}</Text>
          <Text variant="small" color="textMuted">{formatAddressLines(a).join('\n')}</Text>
          <Text variant="small" color="textMuted">{a.phone}</Text>
          <Row gap="md">
            <Button label="Edit" size="sm" variant="outline" icon="create-outline" onPress={() => router.push({ pathname: '/account/address-form', params: { id: a.id } })} />
            <Button label="Delete" size="sm" variant="danger" icon="trash-outline" onPress={() => setToDelete(a.id)} />
          </Row>
        </Card>
      ))}
      <ConfirmDialog visible={Boolean(toDelete)} title="Delete this address?" message="You can add it again at any time." confirmLabel="Delete" destructive loading={remove.isPending} onCancel={() => setToDelete(undefined)} onConfirm={() => toDelete && remove.mutate(toDelete, { onSettled: () => setToDelete(undefined) })} />
    </Screen>
  );
}

export function AddressFormScreen() {
  const params = useLocalSearchParams<{ id?: string; country?: string; select?: string }>();
  const { data } = useAddresses();
  const save = useSaveAddress();
  const setDelivery = useSettingsStore((s) => s.setDelivery);
  const existing = data?.find((a) => a.id === params.id);
  const user = useAuthStore((s) => s.user);
  const [country, setCountry] = useState<CountryCode>(existing?.country ?? (params.country === 'UK' ? 'UK' : params.country === 'GH' ? 'GH' : (user?.country ?? 'GH')));
  const base = { label: existing?.label ?? 'Home', fullName: existing?.fullName ?? user?.name ?? '', isDefault: existing?.isDefault ?? false };
  const gh = useForm<GhAddressForm>({ resolver: zodResolver(ghAddressSchema), mode: 'onTouched', defaultValues: existing?.country === 'GH' ? { ...existing } : { ...base, country: 'GH', phone: '', region: 'Greater Accra', city: '', area: '', landmark: '', ghanaPostGps: '' } });
  const uk = useForm<UkAddressForm>({ resolver: zodResolver(ukAddressSchema), mode: 'onTouched', defaultValues: existing?.country === 'UK' ? { ...existing } : { ...base, country: 'UK', phone: '', line1: '', line2: '', town: '', county: '', postcode: '' } });

  const onSaved = (input: AddressInput) =>
    save.mutate({ input, id: existing?.id }, {
      onSuccess: (list) => {
        if (params.select === '1') {
          const created = existing ? list.find((a) => a.id === existing.id) : list[list.length - 1];
          if (created) setDelivery(created.country, created.id);
        }
        goBack('/account/addresses');
      },
    });
  const submit = country === 'GH' ? gh.handleSubmit((v) => onSaved(v)) : uk.handleSubmit((v) => onSaved(v));

  return (
    <Screen title={existing ? 'Edit address' : 'New address'} scroll padded keyboard testID="address-form">
      {save.isError ? <Notice tone="danger" icon="alert-circle-outline" message={errorMessage(save.error)} /> : null}
      {!existing ? <Segmented<CountryCode> testID="address-country" value={country} onChange={setCountry} options={COUNTRY_CODES.map((c) => ({ value: c, label: COUNTRIES[c].name, leading: COUNTRIES[c].flag }))} /> : null}
      {country === 'GH' ? (
        <>
          <FormInput control={gh.control} name="label" label="Label" placeholder="Home, Office…" />
          <FormInput control={gh.control} name="fullName" label="Recipient full name" autoCapitalize="words" />
          <FormInput control={gh.control} name="phone" label="Phone (+233)" keyboardType="phone-pad" placeholder={COUNTRIES.GH.phonePlaceholder} />
          <Controller control={gh.control} name="region" render={({ field, fieldState }) => <Select testID="address-region" label="Region" value={field.value} options={GH_REGIONS.map((r) => ({ value: r, label: r }))} onChange={field.onChange} error={fieldState.error?.message} />} />
          <FormInput control={gh.control} name="city" label="City / town" placeholder="Accra" />
          <FormInput control={gh.control} name="area" label="Area / neighbourhood" placeholder="East Legon" />
          <FormInput control={gh.control} name="landmark" label="Landmark" placeholder="Near A&C Mall" />
          <FormInput control={gh.control} name="ghanaPostGps" label="GhanaPost GPS address" autoCapitalize="characters" placeholder="GA-183-8164" helper="Find it in the GhanaPostGPS app." />
          <Controller control={gh.control} name="isDefault" render={({ field }) => <SwitchRow title="Make default address" value={field.value} onChange={field.onChange} />} />
        </>
      ) : (
        <>
          <FormInput control={uk.control} name="label" label="Label" placeholder="Home, Office…" />
          <FormInput control={uk.control} name="fullName" label="Recipient full name" autoCapitalize="words" />
          <FormInput control={uk.control} name="phone" label="Phone (+44)" keyboardType="phone-pad" placeholder={COUNTRIES.UK.phonePlaceholder} />
          <FormInput control={uk.control} name="line1" label="Address line 1" placeholder="27 Tib Street" />
          <FormInput control={uk.control} name="line2" label="Address line 2" optional />
          <FormInput control={uk.control} name="town" label="Town / city" placeholder="Manchester" />
          <FormInput control={uk.control} name="county" label="County" optional />
          <FormInput control={uk.control} name="postcode" label="Postcode" autoCapitalize="characters" placeholder="M4 1LX" />
          <Controller control={uk.control} name="isDefault" render={({ field }) => <SwitchRow title="Make default address" value={field.value} onChange={field.onChange} />} />
        </>
      )}
      <Button testID="address-save" label="Save address" size="lg" fullWidth loading={save.isPending} onPress={submit} />
    </Screen>
  );
}

export function PaymentMethodsScreen() {
  const user = useAuthStore((s) => s.user);
  const { data, isPending, isError, error, refetch } = usePaymentMethods();
  const remove = useRemovePaymentMethod();
  const setDefault = useSetDefaultPaymentMethod();
  if (!user) return <NeedsAuth title="Payment methods" redirect="/account/payment-methods" />;
  return (
    <Screen title="Payment methods" scroll padded testID="payments-screen">
      <Notice tone="info" icon="shield-checkmark-outline" message="Simulated wallets. Only a label and the last four digits are stored - never a full card number or CVV. Add new methods during checkout." />
      {isPending ? <ListSkeleton rows={3} /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : !data?.length ? (
        <EmptyState icon="card-outline" title="No saved payment methods" message="Save one at checkout to pay faster next time." />
      ) : data.map((m) => (
        <Card key={m.id} gap="sm" testID={`payment-${m.id}`}>
          <Row gap="sm">
            <Text variant="h3" flex={1}>{`${COUNTRIES[m.country].flag} ${m.label}`}</Text>
            {m.isDefault ? <Badge label={`Default in ${COUNTRIES[m.country].shortName}`} tone="secondary" /> : null}
          </Row>
          <Text variant="small" color="textMuted">{`${PAYMENT_META[m.type].label} · ${m.detail}`}</Text>
          <Row gap="md">
            {!m.isDefault ? <Button label="Make default" size="sm" variant="outline" onPress={() => setDefault.mutate(m.id)} /> : null}
            <Button label="Remove" size="sm" variant="danger" icon="trash-outline" onPress={() => remove.mutate(m.id)} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

export function CouponsScreen() {
  const { data, isPending, isError, error, refetch } = useCoupons();
  const apply = useApplyCoupon();
  return (
    <Screen title="Coupons" scroll padded testID="coupons-screen">
      {isPending ? <ListSkeleton rows={3} /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : (data ?? []).map((c) => {
        const expired = new Date(c.expiresAt).getTime() < Date.now();
        return (
          <Card key={c.code} gap="sm" testID={`coupon-${c.code}`}>
            <Row gap="sm">
              <Text variant="h3" flex={1}>{c.code}</Text>
              <Badge label={expired ? 'Expired' : `Until ${formatDate(c.expiresAt, false)}`} tone={expired ? 'danger' : 'success'} icon={expired ? 'close-circle-outline' : 'time-outline'} />
            </Row>
            <Text variant="bodyStrong">{c.title}</Text>
            <Text variant="small" color="textMuted">{c.description}</Text>
            <Button label="Apply to cart" size="sm" variant="secondary" disabled={expired} loading={apply.isPending && apply.variables === c.code} onPress={() => apply.mutate(c.code, { onSuccess: () => { toast.success(`${c.code} applied to your cart`); router.push('/cart'); }, onError: (e) => toast.error(errorMessage(e)) })} />
          </Card>
        );
      })}
    </Screen>
  );
}

export function MyReviewsScreen() {
  const t = useTheme();
  const user = useAuthStore((s) => s.user);
  const { data, isPending, isError, error, refetch } = useMyReviews();
  if (!user) return <NeedsAuth title="My reviews" redirect="/account/reviews" />;
  return (
    <Screen title="My reviews" scroll padded testID="my-reviews-screen">
      {isPending ? <ListSkeleton rows={3} /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : !data?.length ? (
        <EmptyState icon="star-outline" title="No reviews yet" message="Review items from your delivered orders." actionLabel="View orders" onAction={() => router.push('/orders')} />
      ) : data.map((r) => (
        <Card key={r.id} gap="sm">
          <Row gap="md">
            <ProductImage uri={r.productImage} requestWidth={t.sizes.thumbSm} width={t.sizes.thumbSm} height={t.sizes.thumbSm} radius="sm" />
            <Text variant="smallStrong" flex={1} numberOfLines={2}>{r.productTitle}</Text>
          </Row>
          <Rating value={r.rating} />
          <Text variant="bodyStrong">{r.title}</Text>
          <Text color="textMuted">{r.body}</Text>
          <Text variant="caption" color="textMuted">{formatDate(r.createdAt)}</Text>
        </Card>
      ))}
    </Screen>
  );
}

export function SettingsScreen() {
  const t = useTheme();
  const s = useSettingsStore();
  const user = useAuthStore((st) => st.user);
  const del = useDeleteAccount();
  const [confirm, setConfirm] = useState(false);
  return (
    <Screen title="Settings" scroll testID="settings-screen">
      <View style={{ gap: t.spacing.xl, paddingTop: t.spacing.sm }}>
        <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.sm }}>
          <Text variant="overline" color="textMuted">SHOPPING FROM</Text>
          <Segmented<CountryCode> testID="settings-country" value={s.shoppingCountry} onChange={(c) => { s.setShoppingCountry(c); s.setDelivery(c, undefined); }} options={COUNTRY_CODES.map((c) => ({ value: c, label: COUNTRIES[c].name, leading: COUNTRIES[c].flag }))} />
          <Text variant="overline" color="textMuted">CURRENCY</Text>
          <Segmented<'AUTO' | CurrencyCode> testID="settings-currency" value={s.currencyOverride ?? 'AUTO'} onChange={(c) => s.setCurrencyOverride(c === 'AUTO' ? undefined : c)} options={[{ value: 'AUTO', label: 'Auto' }, { value: 'GHS', label: 'GH₵ Cedi' }, { value: 'GBP', label: '£ Pound' }]} />
          <Text variant="caption" color="textMuted">{`Auto follows your shopping country. Today’s rate: ${formatFxRate()}.`}</Text>
          <Text variant="overline" color="textMuted">THEME</Text>
          <Segmented<ThemeMode> testID="settings-theme" value={s.themeMode} onChange={s.setThemeMode} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </View>
        <Group title="Notifications">
          <SwitchRow testID="pref-orders" icon="cube-outline" title="Order updates" value={s.notificationPrefs.orders} onChange={(v) => s.setNotificationPref('orders', v)} />
          <SwitchRow testID="pref-promos" icon="pricetag-outline" title="Promotions" value={s.notificationPrefs.promos} onChange={(v) => s.setNotificationPref('promos', v)} />
          <SwitchRow testID="pref-drops" icon="trending-down" title="Price drops" value={s.notificationPrefs.priceDrops} onChange={(v) => s.setNotificationPref('priceDrops', v)} />
        </Group>
        {user ? <Group title="Danger zone"><ListRow testID="delete-account" icon="trash-outline" title="Delete account" subtitle="Permanently removes your orders, addresses and reviews" destructive onPress={() => setConfirm(true)} /></Group> : null}
      </View>
      <ConfirmDialog visible={confirm} title="Delete your account?" message="This permanently deletes your profile, orders, addresses, wishlist and reviews. It cannot be undone." confirmLabel="Delete account" destructive icon="warning-outline" loading={del.isPending} onCancel={() => setConfirm(false)} onConfirm={() => del.mutate(undefined, { onSuccess: () => { setConfirm(false); router.dismissTo('/(tabs)'); } })} />
    </Screen>
  );
}

export function HelpScreen() {
  const t = useTheme();
  const { data, isPending, isError, error, refetch } = useFaqs();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | undefined>(undefined);
  const list = useMemo(() => (data ?? []).filter((f) => `${f.question} ${f.answer} ${f.topic}`.toLowerCase().includes(term.trim().toLowerCase())), [data, term]);
  return (
    <Screen title="Help centre" scroll padded keyboard testID="help-screen">
      <Input testID="faq-search" icon="search" placeholder="Search help articles" value={term} onChangeText={setTerm} autoCorrect={false} />
      <Row gap="md">
        <Button label="Chat with us" icon="chatbubbles-outline" flex={1} onPress={() => router.push('/help/chat')} />
        <Button label="Shipping guide" icon="airplane-outline" variant="outline" flex={1} onPress={() => router.push('/help/shipping-guide')} />
      </Row>
      {isPending ? <ListSkeleton rows={4} /> : isError && !data ? <ErrorState error={error} onRetry={() => refetch()} /> : !list.length ? (
        <EmptyState icon="help-circle-outline" title="No articles match" message="Try a different word or chat with support." />
      ) : (
        <Card p="none" hidden>
          {list.map((f, i) => (
            <View key={f.id}>
              {i > 0 ? <Divider /> : null}
              <ListRow testID={`faq-${f.id}`} title={f.question} subtitle={f.topic} chevron={false} onPress={() => setOpen(open === f.id ? undefined : f.id)} />
              {open === f.id ? <Text color="textMuted" style={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md }}>{f.answer}</Text> : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

export function SupportChatScreen() {
  const thread = useSupportThread();
  const send = useSendSupportMessage();
  return (
    <Screen title="Support chat" subtitle="Esi · usually replies in seconds" keyboard testID="support-chat">
      <ChatThread messages={thread.data} loading={thread.isPending} error={thread.error} onRetry={() => thread.refetch()} onSend={(text) => send.mutate(text)} sending={send.isPending} placeholder="Type your question" quickReplies={['Where is my order?', 'How do duties work?', 'Air or sea?', 'Refund status']} />
    </Screen>
  );
}

export function ShippingGuideScreen() {
  const { shipping, duties } = commerceConfig;
  const rate = (m: 'air' | 'sea') => `${formatMoney(shipping.international[m].base.amount, 'GBP')} + ${formatMoney(shipping.international[m].perKg.amount, 'GBP')}/kg · ${formatDaysRange(...shipping.international[m].etaDays)}`;
  return (
    <Screen title="Shipping & customs guide" scroll padded testID="shipping-guide">
      <Card gap="sm"><Text variant="h3">The one rule</Text><Text color="textMuted">We compare where a product ships from with the country of your delivery address. Same country = local. Different country = international. Your nationality and browsing country never matter.</Text></Card>
      <Card gap="sm"><Text variant="h3">Local (GH → GH, UK → UK)</Text>
        {COUNTRY_CODES.map((c) => <Text key={c} color="textMuted">{`${COUNTRIES[c].flag} Delivery ${formatMoney(shipping.local[c].local_delivery.fee.amount, shipping.local[c].local_delivery.fee.currency)} (free over ${formatMoney(shipping.local[c].local_delivery.freeOver?.amount ?? 0, shipping.local[c].local_delivery.fee.currency)}), ${formatDaysRange(...shipping.local[c].local_delivery.etaDays)}. Pickup is free.`}</Text>)}
        <Text color="textMuted">No international shipping and no customs charges.</Text></Card>
      <Card gap="sm"><Text variant="h3">International (GH ⇄ UK)</Text><Text color="textMuted">{`Air (faster): ${rate('air')}`}</Text><Text color="textMuted">{`Sea (cheaper): ${rate('sea')}`}</Text><Text color="textMuted">Fees use the total weight of the shipment, rounded up to the next half kilo.</Text></Card>
      <Card gap="sm"><Text variant="h3">Estimated duties & taxes</Text>
        {COUNTRY_CODES.map((c) => <Text key={c} color="textMuted">{`${COUNTRIES[c].flag} Into ${COUNTRIES[c].name}: about ${Math.round(duties[c].rate * 100)}% of goods + freight. ${duties[c].description}.`}</Text>)}</Card>
      <Card gap="sm"><Text variant="h3">Mixed baskets</Text><Text color="textMuted">Items from Ghana and the UK are split into one shipment per origin, each with its own method, fee, estimate and tracking.</Text></Card>
      <Card gap="sm"><Text variant="h3">Restricted items</Text><Text color="textMuted">Perfume, large lithium batteries, palm oil and foods containing fish cannot be exported. They show “Not available for delivery to” your country and must be removed before checkout.</Text></Card>
    </Screen>
  );
}

const LEGAL: Record<string, { title: string; sections: [string, string][] }> = {
  terms: { title: 'Terms of Sale', sections: [['Using SankoBridge', 'SankoBridge is a marketplace connecting shoppers and independent sellers in Ghana and the United Kingdom. By placing an order you agree to these terms.'], ['Prices and currency', 'Sellers price in their local currency. We convert at our daily rate and lock that rate into your order when you pay.'], ['Shipping and duties', 'International orders include estimated duties and taxes. If the final assessment differs we absorb the difference.'], ['Demo notice', 'This build is a demonstration. No real payments are taken and no goods are shipped.']] },
  privacy: { title: 'Privacy Policy', sections: [['What we store', 'Your profile, addresses, orders and reviews are stored on this device for the demo. Your sign-in token is kept in the device keychain.'], ['Payments', 'We never store full card numbers or CVV codes - only a brand label and the last four digits.'], ['Your choices', 'You can delete your account and all associated data from Settings at any time.']] },
  returns: { title: 'Returns Policy', sections: [['30-day returns', 'Most items can be returned within 30 days of delivery. Made-to-order and ceremonial items have a 14-day window.'], ['How to return', 'Open the order, choose Return or refund, pick a reason and add photos. We reply within one working day.'], ['Refunds', 'Refunds go to your original payment method: about 24 hours for Mobile Money and 3-5 working days for cards.']] },
};

export function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const content = LEGAL[doc] ?? LEGAL.terms;
  return (
    <Screen title={content.title} scroll padded testID="legal-screen">
      {content.sections.map(([heading, body]) => <Card key={heading} gap="sm"><Text variant="h3">{heading}</Text><Text color="textMuted">{body}</Text></Card>)}
    </Screen>
  );
}

export function DevMenuScreen() {
  const dev = useDevStore();
  const reset = useResetDemoData();
  const advance = useAdvanceOrder();
  const logout = useLogout();
  const resetSettings = useSettingsStore((s) => s.reset);
  const { data: orders } = useOrders();
  const active = (orders ?? []).filter((o) => orderGroup(o) === 'active').slice(0, 6);
  if (!DEV_MENU_ENABLED) return <Screen title="Dev menu"><EmptyState icon="construct-outline" title="Not available in this build" /></Screen>;
  return (
    <Screen title="Dev menu" scroll padded testID="dev-menu">
      <Notice tone="warning" icon="construct-outline" message={`Developer tools. Demo logins: ${DEMO_CREDENTIALS.gh.email} / ${DEMO_CREDENTIALS.gh.password} and ${DEMO_CREDENTIALS.uk.email} / ${DEMO_CREDENTIALS.uk.password}.`} />
      <Card p="none" hidden>
        <SwitchRow testID="dev-errors" title="Force network errors" subtitle="Every request fails with a server error" value={dev.forceErrors} onChange={(v) => dev.set({ forceErrors: v })} />
        <SwitchRow testID="dev-offline" title="Simulate offline" subtitle="Requests fail as if there is no connection" value={dev.offline} onChange={(v) => dev.set({ offline: v })} />
        <SwitchRow testID="dev-payment" title="Simulate payment failure" subtitle="The next payment is declined" value={dev.paymentFailure} onChange={(v) => dev.set({ paymentFailure: v })} />
      </Card>
      <Text variant="h3">Advance order status</Text>
      {active.length === 0 ? <Text color="textMuted">Sign in and place an order to see active orders here.</Text> : active.map((o) => (
        <OptionRow key={o.id} testID={`dev-advance-${o.id}`} icon="play-forward-outline" label={o.number} hint={orderHeadline(o)} selected={false} onPress={() => advance.mutate(o.id)} />
      ))}
      <Button testID="dev-reset" label="Reset all demo data" icon="refresh" variant="danger" fullWidth loading={reset.isPending} onPress={() => reset.mutate(undefined, { onSuccess: () => { logout.mutate(); resetSettings(); router.dismissTo('/(tabs)'); } })} />
    </Screen>
  );
}
