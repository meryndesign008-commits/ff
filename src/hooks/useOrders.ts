import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { commerceConfig } from '@/config/commerce';
import { api, errorMessage } from '@/services/api';
import type { ReturnInput } from '@/services/api/types';
import { useIsAuthenticated } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import type { AppNotification, NotificationPrefs, NotificationType, Order, PlaceOrderInput } from '@/types';

import { qk } from './queryClient';

const POLL = commerceConfig.orders.pollMs;

export function useOrders() {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.orders, queryFn: () => api.orders.list(), enabled: authed, refetchInterval: authed ? POLL : false });
}

export function useOrder(id: string) {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.order(id), queryFn: () => api.orders.get(id), enabled: authed && Boolean(id), refetchInterval: POLL });
}

/**
 * Places the order. The idempotency key travels with the request, and the mutation is
 * ignored while one is already pending, so double taps and retries can never double-charge.
 */
export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['place-order'],
    mutationFn: (input: PlaceOrderInput) => api.orders.place(input),
    onSuccess: (order) => {
      queryClient.setQueryData(qk.order(order.id), order);
      void queryClient.invalidateQueries({ queryKey: qk.cart });
      void queryClient.invalidateQueries({ queryKey: qk.orders });
      void queryClient.invalidateQueries({ queryKey: qk.notifications });
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });
}

function useOrderMutation<V>(mutationFn: (variables: V) => Promise<Order>, successMessage: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (order) => {
      queryClient.setQueryData(qk.order(order.id), order);
      void queryClient.invalidateQueries({ queryKey: qk.orders });
      void queryClient.invalidateQueries({ queryKey: qk.notifications });
      toast.success(successMessage);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCancelOrder() {
  return useOrderMutation(({ id, reason }: { id: string; reason: string }) => api.orders.cancel(id, reason), 'Order cancelled - your refund is on its way');
}

export function useRequestReturn() {
  return useOrderMutation(({ id, input }: { id: string; input: ReturnInput }) => api.orders.requestReturn(id, input), 'Return requested');
}

export function useAdvanceOrder() {
  return useOrderMutation((id: string) => api.dev.advanceOrder(id), 'Order moved to its next status');
}

export function useReorder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.orders.reorder(id),
    onSuccess: ({ cart, added, skipped }) => {
      queryClient.setQueryData(qk.cart, cart);
      if (added === 0) toast.warning('None of these items are in stock right now');
      else toast.success(`${added} item${added > 1 ? 's' : ''} added to your cart${skipped ? ` (${skipped} unavailable)` : ''}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/* ---------- notifications ---------- */

const PREF_FOR: Record<NotificationType, keyof NotificationPrefs> = { order: 'orders', promo: 'promos', price_drop: 'priceDrops' };

/** Notifications, filtered by the shopper's notification preferences. */
export function useNotifications() {
  const authed = useIsAuthenticated();
  const prefs = useSettingsStore((s) => s.notificationPrefs);
  return useQuery({
    queryKey: qk.notifications,
    queryFn: () => api.notifications.list(),
    enabled: authed,
    refetchInterval: authed ? POLL : false,
    select: (list: AppNotification[]) => list.filter((n) => prefs[PREF_FOR[n.type]]),
  });
}

export function useUnreadCount(): number {
  const { data } = useNotifications();
  return (data ?? []).filter((n) => !n.read).length;
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onMutate: (id) => {
      queryClient.setQueryData<AppNotification[]>(qk.notifications, (list) => list?.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.notifications }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onMutate: () => {
      queryClient.setQueryData<AppNotification[]>(qk.notifications, (list) => list?.map((n) => ({ ...n, read: true })));
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.notifications }),
  });
}
