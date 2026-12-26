import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BottomSheet, Button, Icon, Notice, OptionRow, PressableScale, Text } from '@/components/ui';
import { COUNTRIES, COUNTRY_CODES } from '@/config/countries';
import { useAddresses } from '@/hooks/useAccount';
import { useIsAuthenticated } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { Address, CountryCode } from '@/types';
import { formatAddressShort } from '@/utils/format';

/** Resolves the saved address currently used for delivery, if any. */
export function useDeliveryAddress(): Address | undefined {
  const { data } = useAddresses();
  const id = useSettingsStore((s) => s.deliveryAddressId);
  return data?.find((a) => a.id === id);
}

/**
 * "Deliver to" selector. Changing it updates the delivery country in the settings store,
 * which immediately re-runs shipping, duties, estimates and eligibility everywhere.
 */
export function DeliverTo({ compact = false }: { compact?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const authed = useIsAuthenticated();
  const country = useSettingsStore((s) => s.deliveryCountry);
  const addressId = useSettingsStore((s) => s.deliveryAddressId);
  const setDelivery = useSettingsStore((s) => s.setDelivery);
  const { data: addresses } = useAddresses();
  const current = addresses?.find((a) => a.id === addressId);
  const meta = COUNTRIES[country];

  const choose = (next: CountryCode, id?: string) => {
    const changed = next !== country;
    setDelivery(next, id);
    setOpen(false);
    if (changed) toast.info(`Delivering to ${COUNTRIES[next].name} - shipping, duties and availability updated`);
  };

  return (
    <>
      <PressableScale
        testID="deliver-to"
        haptic
        accessibilityRole="button"
        accessibilityLabel={`Deliver to ${current ? `${current.label}, ` : ''}${meta.name}. Change delivery location`}
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, minHeight: t.sizes.touch, flexShrink: 1 }}
      >
        <Text variant="h2">{meta.flag}</Text>
        <View style={{ flexShrink: 1 }}>
          {!compact ? (
            <Text variant="caption" color="textMuted">
              Deliver to
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
            <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {current ? `${current.label} · ${formatAddressShort(current)}` : meta.name}
            </Text>
            <Icon name="chevron-down" size="xs" />
          </View>
        </View>
      </PressableScale>

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Where should we deliver?" testID="deliver-to-sheet">
        <Notice tone="info" icon="information-circle-outline" message="Shipping is local when an item ships from the same country as your delivery address, and international when it does not." />
        <Text variant="overline" color="textMuted">
          COUNTRY
        </Text>
        {COUNTRY_CODES.map((code) => (
          <OptionRow
            key={code}
            testID={`deliver-country-${code}`}
            leading={COUNTRIES[code].flag}
            label={COUNTRIES[code].name}
            hint={`Prices in your currency · ${code === 'GH' ? 'MoMo and card' : 'Card and wallets'}`}
            selected={country === code && !addressId}
            onPress={() => choose(code)}
          />
        ))}
        {authed && addresses?.length ? (
          <>
            <Text variant="overline" color="textMuted">
              SAVED ADDRESSES
            </Text>
            {addresses.map((a) => (
              <OptionRow
                key={a.id}
                testID={`deliver-address-${a.id}`}
                leading={COUNTRIES[a.country].flag}
                label={a.label}
                hint={`${a.fullName} · ${formatAddressShort(a)}`}
                selected={addressId === a.id}
                onPress={() => choose(a.country, a.id)}
              />
            ))}
          </>
        ) : null}
        <Button
          label={authed ? 'Manage addresses' : 'Sign in to use saved addresses'}
          variant="ghost"
          icon={authed ? 'location-outline' : 'log-in-outline'}
          onPress={() => {
            setOpen(false);
            router.push(authed ? '/account/addresses' : '/login');
          }}
        />
      </BottomSheet>
    </>
  );
}
