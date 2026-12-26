import { create } from 'zustand';

import { haptics } from '@/utils/haptics';

export type ToastTone = 'info' | 'success' | 'error' | 'warning';

export interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState {
  toast?: ToastData;
  show: (toast: Omit<ToastData, 'id' | 'tone'> & { tone?: ToastTone }) => void;
  hide: (id?: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toast: undefined,
  show: (toast) => {
    const tone = toast.tone ?? 'info';
    if (tone === 'error') haptics.error();
    else if (tone === 'success') haptics.success();
    set({ toast: { ...toast, tone, id: nextId++ } });
  },
  hide: (id) => {
    if (id === undefined || get().toast?.id === id) set({ toast: undefined });
  },
}));

/** Imperative helper usable from hooks and mutation callbacks. */
export const toast = {
  info: (message: string) => useToastStore.getState().show({ message, tone: 'info' }),
  success: (message: string) => useToastStore.getState().show({ message, tone: 'success' }),
  error: (message: string) => useToastStore.getState().show({ message, tone: 'error' }),
  warning: (message: string) => useToastStore.getState().show({ message, tone: 'warning' }),
  action: (message: string, actionLabel: string, onAction: () => void) =>
    useToastStore.getState().show({ message, tone: 'info', actionLabel, onAction }),
};
