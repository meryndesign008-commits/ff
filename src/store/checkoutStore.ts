import { create } from 'zustand';

import type { CountryCode, PaymentSelection, PlaceOrderInput, ShippingMethod } from '@/types';
import { uid } from '@/utils/format';

interface CheckoutState {
  /** Shipping method chosen per shipment, keyed by the shipment's origin country. */
  methods: Partial<Record<CountryCode, ShippingMethod>>;
  payment?: PaymentSelection;
  /** One key per checkout attempt; reused on retry so a failed payment can never create two orders. */
  idempotencyKey: string;
  /** The exact request that failed, kept so "Try again" resubmits it unchanged. */
  failedInput?: PlaceOrderInput;
  failureMessage?: string;
  setMethod: (origin: CountryCode, method: ShippingMethod) => void;
  setPayment: (payment?: PaymentSelection) => void;
  setFailure: (input?: PlaceOrderInput, message?: string) => void;
  /** Call after a successful order so the next checkout gets a fresh key. */
  reset: () => void;
}

export const useCheckoutStore = create<CheckoutState>((set) => ({
  methods: {},
  payment: undefined,
  idempotencyKey: uid('idem'),
  failedInput: undefined,
  failureMessage: undefined,
  setMethod: (origin, method) => set((s) => ({ methods: { ...s.methods, [origin]: method } })),
  setPayment: (payment) => set({ payment }),
  setFailure: (failedInput, failureMessage) => set({ failedInput, failureMessage }),
  reset: () => set({ methods: {}, payment: undefined, idempotencyKey: uid('idem'), failedInput: undefined, failureMessage: undefined }),
}));
