import { View } from 'react-native';

import { useCurrency } from '@/store/settingsStore';
import { useTheme, type TypeKey } from '@/theme';
import type { CurrencyCode } from '@/types';
import { convertMinor, discountPercent, formatMoney } from '@/utils/money';

import { Text } from './Text';

interface PriceProps {
  /** Amount in `currency` minor units (the product's origin currency). */
  amount: number;
  currency: CurrencyCode;
  compareAt?: number;
  size?: 'sm' | 'md' | 'lg';
  /** Show the origin-currency price as secondary text when a conversion happened. */
  showOriginal?: boolean;
  showDiscount?: boolean;
}

/** Displays a price in the shopper's currency, converting from the origin currency when needed. */
export function Price({ amount, currency, compareAt, size = 'md', showOriginal = false, showDiscount = false }: PriceProps) {
  const t = useTheme();
  const display = useCurrency();
  const converted = currency !== display;
  const value = convertMinor(amount, currency, display);
  const was = compareAt && compareAt > amount ? convertMinor(compareAt, currency, display) : undefined;
  const variant: TypeKey = size === 'lg' ? 'h1' : size === 'md' ? 'bodyStrong' : 'smallStrong';
  const pct = discountPercent(amount, compareAt);
  const label = `${formatMoney(value, display)}${was ? `, was ${formatMoney(was, display)}` : ''}${converted && showOriginal ? `, originally ${formatMoney(amount, currency)}` : ''}`;
  return (
    <View accessible accessibilityLabel={label} style={{ gap: t.spacing.xxs }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: t.spacing.sm }}>
        <Text variant={variant} color={was ? 'primary' : 'text'}>
          {formatMoney(value, display)}
        </Text>
        {was ? (
          <Text variant={size === 'lg' ? 'body' : 'caption'} color="textMuted" strike>
            {formatMoney(was, display)}
          </Text>
        ) : null}
        {showDiscount && pct > 0 ? (
          <Text variant={size === 'lg' ? 'bodyStrong' : 'caption'} color="success">
            {`Save ${pct}%`}
          </Text>
        ) : null}
      </View>
      {converted && showOriginal ? (
        <Text variant="caption" color="textMuted">
          {`Seller price ${formatMoney(amount, currency)} · converted at today’s rate`}
        </Text>
      ) : null}
    </View>
  );
}

/** Plain money text for amounts that are already in the display / order currency. */
export function MoneyText({ amount, currency, variant = 'body', strong }: { amount: number; currency: CurrencyCode; variant?: TypeKey; strong?: boolean }) {
  return <Text variant={strong ? 'bodyStrong' : variant}>{formatMoney(amount, currency)}</Text>;
}
