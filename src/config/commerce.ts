import type { CountryCode, CurrencyCode, Money, ShippingMethod } from '@/types';

/**
 * SINGLE SOURCE OF TRUTH for every commercial number in the app:
 * FX, shipping rates, duty percentages, delivery estimates and order timing.
 * Nothing in screens, services or pure functions hardcodes these values.
 */

const money = (amount: number, currency: CurrencyCode): Money => ({ amount, currency });

export interface LocalRate {
  fee: Money;
  /** Items subtotal (in local currency) above which delivery is free. */
  freeOver?: Money;
  etaDays: [number, number];
}

export interface InternationalRate {
  base: Money;
  perKg: Money;
  /** Chargeable weight is rounded up to this step (kg). */
  weightStepKg: number;
  etaDays: [number, number];
}

export interface CommerceConfig {
  fx: { rateScaled: number; scale: number; asOf: string };
  shipping: {
    local: Record<CountryCode, { local_delivery: LocalRate; pickup: LocalRate }>;
    international: { air: InternationalRate; sea: InternationalRate };
    defaultMethod: { local: ShippingMethod; international: ShippingMethod };
  };
  /** Estimated import duties & taxes charged by the DESTINATION country on international shipments. */
  duties: Record<CountryCode, { rate: number; description: string }>;
  orders: {
    /** Mock backend: a new order moves one status forward every N ms. */
    autoAdvanceMs: number;
    /** Client polling interval while signed in. */
    pollMs: number;
    lowStockThreshold: number;
    maxQuantityPerLine: number;
  };
  flashDeals: { durationHours: number };
}

export const commerceConfig: CommerceConfig = {
  // Mock FX: 1 GBP = 19.60 GHS. Stored scaled so conversions are integer-only.
  fx: { rateScaled: 196000, scale: 10000, asOf: '2026-12-01T00:00:00.000Z' },
  shipping: {
    local: {
      GH: {
        local_delivery: { fee: money(2500, 'GHS'), freeOver: money(60000, 'GHS'), etaDays: [1, 3] },
        pickup: { fee: money(0, 'GHS'), etaDays: [1, 2] },
      },
      UK: {
        local_delivery: { fee: money(399, 'GBP'), freeOver: money(4000, 'GBP'), etaDays: [1, 3] },
        pickup: { fee: money(0, 'GBP'), etaDays: [1, 2] },
      },
    },
    international: {
      air: { base: money(650, 'GBP'), perKg: money(780, 'GBP'), weightStepKg: 0.5, etaDays: [5, 9] },
      sea: { base: money(450, 'GBP'), perKg: money(210, 'GBP'), weightStepKg: 0.5, etaDays: [35, 50] },
    },
    defaultMethod: { local: 'local_delivery', international: 'air' },
  },
  duties: {
    GH: { rate: 0.22, description: 'Import duty, VAT and levies collected by Ghana Revenue Authority' },
    UK: { rate: 0.2, description: 'Import VAT and duty collected by HMRC' },
  },
  orders: {
    autoAdvanceMs: 40_000,
    pollMs: 15_000,
    lowStockThreshold: 5,
    maxQuantityPerLine: 10,
  },
  flashDeals: { durationHours: 8 },
};

/** Mock network behaviour. Tests set latency to zero through `setMockLatency`. */
export const mockNetworkConfig = {
  latencyMs: [300, 1200] as [number, number],
  momoApprovalMs: 3500,
  pageSize: 12,
  demoOtp: '123456',
};

export function setMockLatency(range: [number, number], momoApprovalMs = range[1]): void {
  mockNetworkConfig.latencyMs = range;
  mockNetworkConfig.momoApprovalMs = momoApprovalMs;
}

export const DEV_MENU_ENABLED: boolean = __DEV__ || process.env.EXPO_PUBLIC_ENABLE_DEV_MENU === '1';

export const DEMO_CREDENTIALS = {
  gh: { email: 'ama@sankobridge.app', password: 'Akwaaba123' },
  uk: { email: 'oliver@sankobridge.app', password: 'Cheerio123' },
};
