import type { CountryCode, CurrencyCode, PaymentMethodType, IconName } from '@/types';

export interface CountryMeta {
  code: CountryCode;
  name: string;
  shortName: string;
  /** Flags are the only emoji used in the UI. */
  flag: string;
  currency: CurrencyCode;
  dialCode: string;
  phonePlaceholder: string;
  hubCity: string;
  paymentMethods: PaymentMethodType[];
}

export const COUNTRIES: Record<CountryCode, CountryMeta> = {
  GH: {
    code: 'GH',
    name: 'Ghana',
    shortName: 'Ghana',
    flag: '🇬🇭',
    currency: 'GHS',
    dialCode: '+233',
    phonePlaceholder: '+233 24 123 4567',
    hubCity: 'Accra',
    paymentMethods: ['mtn_momo', 'telecel_cash', 'at_money', 'card'],
  },
  UK: {
    code: 'UK',
    name: 'United Kingdom',
    shortName: 'UK',
    flag: '🇬🇧',
    currency: 'GBP',
    dialCode: '+44',
    phonePlaceholder: '+44 7700 900123',
    hubCity: 'London',
    paymentMethods: ['card', 'apple_pay', 'google_pay', 'paypal'],
  },
};

export const COUNTRY_CODES: CountryCode[] = ['GH', 'UK'];

export const otherCountry = (c: CountryCode): CountryCode => (c === 'GH' ? 'UK' : 'GH');

export const CURRENCIES: Record<CurrencyCode, { code: CurrencyCode; symbol: string; name: string }> = {
  GHS: { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian cedi' },
  GBP: { code: 'GBP', symbol: '£', name: 'Pound sterling' },
};

export const GH_REGIONS = [
  'Ahafo',
  'Ashanti',
  'Bono',
  'Bono East',
  'Central',
  'Eastern',
  'Greater Accra',
  'North East',
  'Northern',
  'Oti',
  'Savannah',
  'Upper East',
  'Upper West',
  'Volta',
  'Western',
  'Western North',
] as const;

export const PAYMENT_META: Record<
  PaymentMethodType,
  { label: string; icon: IconName; kind: 'momo' | 'card' | 'wallet'; hint: string }
> = {
  mtn_momo: { label: 'MTN Mobile Money', icon: 'phone-portrait-outline', kind: 'momo', hint: 'Approve the prompt on your MTN line' },
  telecel_cash: { label: 'Telecel Cash', icon: 'phone-portrait-outline', kind: 'momo', hint: 'Approve the prompt on your Telecel line' },
  at_money: { label: 'AT Money', icon: 'phone-portrait-outline', kind: 'momo', hint: 'Approve the prompt on your AT line' },
  card: { label: 'Debit / credit card', icon: 'card-outline', kind: 'card', hint: 'Visa or Mastercard' },
  apple_pay: { label: 'Apple Pay', icon: 'logo-apple', kind: 'wallet', hint: 'Pay with Face ID or Touch ID' },
  google_pay: { label: 'Google Pay', icon: 'logo-google', kind: 'wallet', hint: 'Pay with your Google account' },
  paypal: { label: 'PayPal', icon: 'logo-paypal', kind: 'wallet', hint: 'You will confirm in PayPal' },
};
