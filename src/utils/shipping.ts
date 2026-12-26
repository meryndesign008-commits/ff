import { commerceConfig, type CommerceConfig } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import type { CountryCode, CurrencyCode, RouteType, ShippingMethod } from '@/types';

import { convertMinor, type FxRate } from './money';

export interface ShippingOption {
  method: ShippingMethod;
  label: string;
  description: string;
  /** Fee in the quote currency, minor units. */
  fee: number;
  etaMinDays: number;
  etaMaxDays: number;
}

/** The rule: compare PRODUCT ORIGIN with DELIVERY ADDRESS COUNTRY. Nothing else matters. */
export function getRouteType(origin: CountryCode, destination: CountryCode): RouteType {
  return origin === destination ? 'local' : 'international';
}

export function chargeableKg(weightGrams: number, stepKg: number): number {
  const kg = Math.max(weightGrams, 1) / 1000;
  return Math.ceil(kg / stepKg - 1e-9) * stepKg;
}

export const SHIPPING_METHOD_LABEL: Record<ShippingMethod, string> = {
  local_delivery: 'Local delivery',
  pickup: 'Pickup',
  air: 'Air freight',
  sea: 'Sea freight',
};

export interface ShippingOptionsInput {
  origin: CountryCode;
  destination: CountryCode;
  weightGrams: number;
  /** Items subtotal for this shipment in `currency` (used for free-delivery thresholds). */
  itemsSubtotal: number;
  currency: CurrencyCode;
  fx?: FxRate;
  config?: CommerceConfig;
}

export function getShippingOptions({
  origin,
  destination,
  weightGrams,
  itemsSubtotal,
  currency,
  fx = commerceConfig.fx,
  config = commerceConfig,
}: ShippingOptionsInput): ShippingOption[] {
  if (getRouteType(origin, destination) === 'local') {
    const rates = config.shipping.local[destination];
    const delivery = rates.local_delivery;
    const subtotalLocal = convertMinor(itemsSubtotal, currency, delivery.fee.currency, fx);
    const free = delivery.freeOver !== undefined && subtotalLocal >= delivery.freeOver.amount;
    return [
      {
        method: 'local_delivery',
        label: SHIPPING_METHOD_LABEL.local_delivery,
        description: free ? 'Free delivery on this order' : `Courier to your door in ${COUNTRIES[destination].shortName}`,
        fee: free ? 0 : convertMinor(delivery.fee.amount, delivery.fee.currency, currency, fx),
        etaMinDays: delivery.etaDays[0],
        etaMaxDays: delivery.etaDays[1],
      },
      {
        method: 'pickup',
        label: SHIPPING_METHOD_LABEL.pickup,
        description: `Collect from the seller's pickup point`,
        fee: convertMinor(rates.pickup.fee.amount, rates.pickup.fee.currency, currency, fx),
        etaMinDays: rates.pickup.etaDays[0],
        etaMaxDays: rates.pickup.etaDays[1],
      },
    ];
  }

  const build = (method: 'air' | 'sea', description: string): ShippingOption => {
    const rate = config.shipping.international[method];
    const kg = chargeableKg(weightGrams, rate.weightStepKg);
    const feeBase = rate.base.amount + Math.round(rate.perKg.amount * kg);
    return {
      method,
      label: SHIPPING_METHOD_LABEL[method],
      description,
      fee: convertMinor(feeBase, rate.base.currency, currency, fx),
      etaMinDays: rate.etaDays[0],
      etaMaxDays: rate.etaDays[1],
    };
  };

  return [build('air', 'Faster - flown between Accra and London'), build('sea', 'Cheaper - shipped by container')];
}

export function isMethodValidForRoute(method: ShippingMethod | undefined, route: RouteType): method is ShippingMethod {
  if (!method) return false;
  return route === 'local' ? method === 'local_delivery' || method === 'pickup' : method === 'air' || method === 'sea';
}

/** Picks the shopper's choice when it is valid for the route, otherwise the configured default. */
export function resolveMethod(
  selected: ShippingMethod | undefined,
  route: RouteType,
  config: CommerceConfig = commerceConfig,
): ShippingMethod {
  return isMethodValidForRoute(selected, route) ? selected : config.shipping.defaultMethod[route];
}

/** Estimated duties & taxes for one shipment. Local shipments never attract duties. */
export function estimateDuties(
  route: RouteType,
  destination: CountryCode,
  dutiableValue: number,
  config: CommerceConfig = commerceConfig,
): number {
  if (route === 'local') return 0;
  return Math.round(Math.max(dutiableValue, 0) * config.duties[destination].rate);
}

export function deliveryLabel(origin: CountryCode, destination: CountryCode): string {
  return origin === destination ? 'Local delivery' : `Ships from ${COUNTRIES[origin].shortName}`;
}

export function restrictionMessage(destination: CountryCode): string {
  return `Not available for delivery to ${COUNTRIES[destination].name}`;
}
