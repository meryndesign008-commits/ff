import { View } from 'react-native';

import { Divider, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import type { CurrencyCode } from '@/types';
import { formatMoney } from '@/utils/money';

interface PriceBreakdownProps {
  currency: CurrencyCode;
  subtotal: number;
  discount: number;
  shipping: number;
  duties: number;
  total: number;
  itemCount?: number;
  couponCode?: string;
  /** True when at least one shipment is international (controls the duties row copy). */
  hasInternational: boolean;
  totalLabel?: string;
}

function Line({ label, value, hint, testID, strong, tone }: { label: string; value: string; hint?: string; testID?: string; strong?: boolean; tone?: 'success' }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text variant={strong ? 'h3' : 'body'} color={strong ? 'text' : 'textMuted'}>
          {label}
        </Text>
        {hint ? (
          <Text variant="caption" color="textMuted">
            {hint}
          </Text>
        ) : null}
      </View>
      <Text testID={testID} variant={strong ? 'h3' : 'bodyStrong'} color={tone ?? 'text'}>
        {value}
      </Text>
    </View>
  );
}

/** Subtotal, discount, shipping, estimated duties & taxes, total. Used by cart, checkout, order and receipt. */
export function PriceBreakdown({ currency, subtotal, discount, shipping, duties, total, itemCount, couponCode, hasInternational, totalLabel = 'Total' }: PriceBreakdownProps) {
  const t = useTheme();
  return (
    <View testID="price-breakdown" style={{ gap: t.spacing.md }}>
      <Line testID="summary-subtotal" label={itemCount !== undefined ? `Subtotal (${itemCount} item${itemCount === 1 ? '' : 's'})` : 'Subtotal'} value={formatMoney(subtotal, currency)} />
      {discount > 0 ? <Line testID="summary-discount" label={couponCode ? `Discount (${couponCode})` : 'Discount'} value={formatMoney(-discount, currency)} tone="success" /> : null}
      <Line testID="summary-shipping" label="Shipping" value={shipping === 0 ? 'Free' : formatMoney(shipping, currency)} />
      <Line
        testID="summary-duties"
        label="Estimated duties & taxes"
        hint={hasInternational ? 'Paid now so nothing is due on delivery' : 'None - local delivery has no customs charges'}
        value={formatMoney(duties, currency)}
      />
      <Divider />
      <Line testID="summary-total" label={totalLabel} value={formatMoney(total, currency)} strong />
    </View>
  );
}
