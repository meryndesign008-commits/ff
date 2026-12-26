import { create } from 'zustand';

interface DevState {
  forceErrors: boolean;
  offline: boolean;
  paymentFailure: boolean;
  set: (patch: Partial<Pick<DevState, 'forceErrors' | 'offline' | 'paymentFailure'>>) => void;
}

/** Developer switches read by the mock network layer. Not persisted on purpose. */
export const useDevStore = create<DevState>((set) => ({
  forceErrors: false,
  offline: false,
  paymentFailure: false,
  set: (patch) => set(patch),
}));
