import { commerceConfig } from '@/config/commerce';
import { CURRENCIES } from '@/config/countries';
import type { CountryCode, CurrencyCode, FxSnapshot, Money } from '@/types';

export type FxRate = Pick<FxSnapshot, 'rateScaled' | 'scale'>;

export const currencyForCountry = (country: CountryCode): CurrencyCode => (country === 'GH' ? 'GHS' : 'GBP');

/** Integer division rounded half away from zero. */
export function roundDiv(numerator: number, denominator: number): number {
  const sign = numerator < 0 ? -1 : 1;
  const n = Math.abs(numerator);
  return sign * Math.floor((2 * n + denominator) / (2 * denominator));
}

/**
 * Converts minor units between GBP and GHS using integer arithmetic only.
 * The rate is GHS per 1 GBP, scaled by `fx.scale`.
 */
export function convertMinor(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fx: FxRate = commerceConfig.fx,
): number {
  if (from === to) return amount;
  if (from === 'GBP' && to === 'GHS') return roundDiv(amount * fx.rateScaled, fx.scale);
  return roundDiv(amount * fx.scale, fx.rateScaled);
}

export function convertMoney(value: Money, to: CurrencyCode, fx: FxRate = commerceConfig.fx): Money {
  return { amount: convertMinor(value.amount, value.currency, to, fx), currency: to };
}

export interface FormatMoneyOptions {
  /** Drop ".00" for whole amounts (used on compact chips). */
  trimZeros?: boolean;
  showSign?: boolean;
}

/** The ONE place money becomes a string. `formatMoney(123450, 'GHS') -> "GH₵1,234.50"`. */
export function formatMoney(amount: number, currency: CurrencyCode, options: FormatMoneyOptions = {}): string {
  const negative = amount < 0;
  const abs = Math.abs(Math.trunc(amount));
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimals = options.trimZeros && minor === 0 ? '' : `.${String(minor).padStart(2, '0')}`;
  const sign = negative ? '-' : options.showSign ? '+' : '';
  return `${sign}${CURRENCIES[currency].symbol}${grouped}${decimals}`;
}

export function formatFxRate(fx: FxRate = commerceConfig.fx): string {
  return `£1 = GH₵${(fx.rateScaled / fx.scale).toFixed(2)}`;
}

export function discountPercent(price: number, compareAt?: number): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

/** Parses user input such as "12.5" into minor units. Returns undefined for invalid input. */
export function parseMajorToMinor(input: string): number | undefined {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (!cleaned) return undefined;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return undefined;
  return Math.round(value * 100);
}
