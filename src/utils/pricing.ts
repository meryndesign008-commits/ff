import { commerceConfig, type CommerceConfig } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import type { CartLine, CountryCode, Coupon, CurrencyCode, Product, RouteType, ShippingMethod } from '@/types';

import { convertMinor, formatMoney, type FxRate } from './money';
import {
  estimateDuties,
  getRouteType,
  getShippingOptions,
  resolveMethod,
  restrictionMessage,
  type ShippingOption,
} from './shipping';

export function variantOf(product: Product, variantId?: string) {
  return variantId ? product.variants?.find((v) => v.id === variantId) : undefined;
}

/** Unit price in the product's origin currency. */
export function unitPriceOf(product: Product, variantId?: string): number {
  return product.price + (variantOf(product, variantId)?.priceDelta ?? 0);
}

export function stockOf(product: Product, variantId?: string): number {
  const variant = variantOf(product, variantId);
  return variant ? variant.stock : product.stock;
}

export function totalStock(product: Product): number {
  return product.variants?.length ? product.variants.reduce((sum, v) => sum + v.stock, 0) : product.stock;
}

export function shipsTo(product: Product, destination: CountryCode): boolean {
  return product.shipsTo.includes(destination);
}

export interface PricedLine {
  key: string;
  productId: string;
  variantId?: string;
  variantLabel?: string;
  title: string;
  image: string;
  origin: CountryCode;
  sellerId: string;
  quantity: number;
  /** Unit price in the quote currency. */
  unitPrice: number;
  lineTotal: number;
  originalUnitPrice: number;
  originalCurrency: CurrencyCode;
  weightGrams: number;
  stock: number;
  restricted: boolean;
  outOfStock: boolean;
  exceedsStock: boolean;
  priceChanged: boolean;
}

export interface ShipmentQuote {
  origin: CountryCode;
  destination: CountryCode;
  routeType: RouteType;
  lines: PricedLine[];
  itemsSubtotal: number;
  weightGrams: number;
  options: ShippingOption[];
  method: ShippingMethod;
  selectedOption: ShippingOption;
  fee: number;
  /** Estimated duties & taxes - always 0 for local shipments. */
  duties: number;
}

export type CouponStatus =
  | { state: 'none' }
  | { state: 'applied'; coupon: Coupon; discount: number; message: string }
  | { state: 'invalid'; coupon: Coupon; reason: 'expired' | 'min_spend' | 'not_applicable'; message: string };

export interface CartQuote {
  currency: CurrencyCode;
  destination: CountryCode;
  shipments: ShipmentQuote[];
  /** Selected lines that cannot be delivered to the destination. */
  restrictedLines: PricedLine[];
  /** Selected lines with no stock at all. */
  unavailableLines: PricedLine[];
  itemCount: number;
  subtotal: number;
  discount: number;
  shipping: number;
  duties: number;
  total: number;
  coupon: CouponStatus;
  blockers: string[];
  canCheckout: boolean;
}

export interface QuoteInput {
  lines: CartLine[];
  destination: CountryCode;
  currency: CurrencyCode;
  coupon?: Coupon;
  methods?: Partial<Record<CountryCode, ShippingMethod>>;
  fx?: FxRate;
  config?: CommerceConfig;
  now?: Date;
}

export function priceLine(line: CartLine, destination: CountryCode, currency: CurrencyCode, fx: FxRate): PricedLine {
  const { product } = line;
  const variant = variantOf(product, line.variantId);
  const originalUnitPrice = unitPriceOf(product, line.variantId);
  const unitPrice = convertMinor(originalUnitPrice, product.currency, currency, fx);
  const stock = stockOf(product, line.variantId);
  return {
    key: line.key,
    productId: product.id,
    variantId: line.variantId,
    variantLabel: variant ? `${product.variantName ?? 'Option'}: ${variant.label}` : undefined,
    title: product.title,
    image: product.images[variant?.imageIndex ?? 0] ?? product.images[0] ?? '',
    origin: product.origin,
    sellerId: product.sellerId,
    quantity: line.quantity,
    unitPrice,
    lineTotal: unitPrice * line.quantity,
    originalUnitPrice,
    originalCurrency: product.currency,
    weightGrams: product.weightGrams,
    stock,
    restricted: !shipsTo(product, destination),
    outOfStock: stock <= 0,
    exceedsStock: stock > 0 && line.quantity > stock,
    priceChanged: line.priceAtAdd !== originalUnitPrice,
  };
}

export function evaluateCoupon(
  coupon: Coupon | undefined,
  subtotal: number,
  localShippingTotal: number,
  currency: CurrencyCode,
  fx: FxRate = commerceConfig.fx,
  now: Date = new Date(),
): CouponStatus {
  if (!coupon) return { state: 'none' };
  if (new Date(coupon.expiresAt).getTime() < now.getTime()) {
    return { state: 'invalid', coupon, reason: 'expired', message: `${coupon.code} has expired` };
  }
  if (coupon.minSpend) {
    const min = convertMinor(coupon.minSpend.amount, coupon.minSpend.currency, currency, fx);
    if (subtotal < min) {
      return {
        state: 'invalid',
        coupon,
        reason: 'min_spend',
        message: `Spend ${formatMoney(min - subtotal, currency)} more to use ${coupon.code} (minimum ${formatMoney(min, currency)})`,
      };
    }
  }
  let discount = 0;
  if (coupon.type === 'percent') {
    discount = Math.round((subtotal * coupon.value) / 100);
  } else if (coupon.type === 'fixed') {
    discount = convertMinor(coupon.value, coupon.currency ?? currency, currency, fx);
  } else {
    if (localShippingTotal <= 0) {
      return {
        state: 'invalid',
        coupon,
        reason: 'not_applicable',
        message: `${coupon.code} only covers paid local delivery`,
      };
    }
    return {
      state: 'applied',
      coupon,
      discount: localShippingTotal,
      message: `${coupon.code} applied - free local delivery`,
    };
  }
  if (coupon.maxDiscount) {
    discount = Math.min(discount, convertMinor(coupon.maxDiscount.amount, coupon.maxDiscount.currency, currency, fx));
  }
  discount = Math.min(discount, subtotal);
  return { state: 'applied', coupon, discount, message: `${coupon.code} applied - you save ${formatMoney(discount, currency)}` };
}

/** Splits `amount` across `weights` proportionally so the parts always sum to `amount`. */
export function allocate(amount: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || amount === 0) return weights.map(() => 0);
  const parts = weights.map((w) => Math.floor((amount * w) / total));
  let remainder = amount - parts.reduce((a, b) => a + b, 0);
  for (let i = 0; remainder > 0; i = (i + 1) % parts.length) {
    if (weights[i] > 0) {
      parts[i] += 1;
      remainder -= 1;
    }
  }
  return parts;
}

/**
 * The single pricing engine used by the cart, checkout AND the mock server when it
 * re-validates an order. A mixed-origin cart is split into one shipment per origin.
 */
export function quoteCart({
  lines,
  destination,
  currency,
  coupon,
  methods = {},
  fx = commerceConfig.fx,
  config = commerceConfig,
  now = new Date(),
}: QuoteInput): CartQuote {
  const active = lines.filter((l) => l.selected && !l.savedForLater).map((l) => priceLine(l, destination, currency, fx));
  const restrictedLines = active.filter((l) => l.restricted);
  const unavailableLines = active.filter((l) => !l.restricted && l.outOfStock);
  const shippable = active.filter((l) => !l.restricted && !l.outOfStock);

  const origins: CountryCode[] = (['GH', 'UK'] as CountryCode[]).filter((o) => shippable.some((l) => l.origin === o));
  // Local shipment first so the shopper sees what arrives soonest at the top.
  origins.sort((a, b) => Number(b === destination) - Number(a === destination));

  const drafts = origins.map((origin) => {
    const group = shippable.filter((l) => l.origin === origin);
    const routeType = getRouteType(origin, destination);
    const itemsSubtotal = group.reduce((sum, l) => sum + l.lineTotal, 0);
    const weightGrams = group.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);
    const options = getShippingOptions({ origin, destination, weightGrams, itemsSubtotal, currency, fx, config });
    const method = resolveMethod(methods[origin], routeType, config);
    const selectedOption = options.find((o) => o.method === method) ?? options[0];
    return { origin, destination, routeType, lines: group, itemsSubtotal, weightGrams, options, method, selectedOption };
  });

  const subtotal = drafts.reduce((sum, d) => sum + d.itemsSubtotal, 0);
  const localShippingTotal = drafts.filter((d) => d.routeType === 'local').reduce((s, d) => s + d.selectedOption.fee, 0);
  const couponStatus = evaluateCoupon(coupon, subtotal, localShippingTotal, currency, fx, now);
  const isFreeDelivery = couponStatus.state === 'applied' && couponStatus.coupon.type === 'free_local_delivery';
  const itemDiscount = couponStatus.state === 'applied' && !isFreeDelivery ? couponStatus.discount : 0;
  const discountShares = allocate(
    itemDiscount,
    drafts.map((d) => d.itemsSubtotal),
  );

  const shipments: ShipmentQuote[] = drafts.map((d, i) => {
    const fee = d.selectedOption.fee;
    // Customs value = what was actually paid for the goods + freight.
    const duties = estimateDuties(d.routeType, destination, d.itemsSubtotal - discountShares[i] + fee, config);
    return { ...d, fee, duties };
  });

  const shipping = shipments.reduce((sum, s) => sum + s.fee, 0);
  const duties = shipments.reduce((sum, s) => sum + s.duties, 0);
  const discount = couponStatus.state === 'applied' ? couponStatus.discount : 0;
  const total = Math.max(subtotal + shipping + duties - discount, 0);

  const blockers: string[] = [];
  if (restrictedLines.length) {
    blockers.push(
      `${restrictedLines.length} item${restrictedLines.length > 1 ? 's are' : ' is'} ${restrictionMessage(destination).toLowerCase()}. Remove ${restrictedLines.length > 1 ? 'them' : 'it'} to continue.`,
    );
  }
  if (unavailableLines.length) blockers.push('Remove out-of-stock items to continue.');
  if (shippable.some((l) => l.exceedsStock)) blockers.push('Reduce quantities that exceed available stock.');
  if (!shippable.length && !restrictedLines.length && !unavailableLines.length) blockers.push('Select at least one item.');

  return {
    currency,
    destination,
    shipments,
    restrictedLines,
    unavailableLines,
    itemCount: shippable.reduce((sum, l) => sum + l.quantity, 0),
    subtotal,
    discount,
    shipping,
    duties,
    total,
    coupon: couponStatus,
    blockers,
    canCheckout: blockers.length === 0,
  };
}

export function shipmentTitle(origin: CountryCode, destination: CountryCode): string {
  return origin === destination
    ? `Local shipment within ${COUNTRIES[destination].shortName}`
    : `International shipment from ${COUNTRIES[origin].shortName}`;
}
