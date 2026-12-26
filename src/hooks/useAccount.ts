import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { api, errorMessage } from '@/services/api';
import type { CreateReviewInput } from '@/services/api/types';
import { useIsAuthenticated } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import type { AddressInput, ChatMessage, CountryCode, PaymentMethodType, SellerProfile } from '@/types';

import { qk } from './queryClient';

const CHAT_POLL_MS = 2000;

/** Mutation whose result replaces a cached list. */
function useListMutation<V, T>(key: QueryKey, mutationFn: (variables: V) => Promise<T>, successMessage?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      if (successMessage) toast.success(successMessage);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useAddresses() {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.addresses, queryFn: () => api.account.addresses(), enabled: authed });
}

export function useSaveAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, id }: { input: AddressInput; id?: string }) => api.account.saveAddress(input, id),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.addresses, data);
      toast.success('Address saved');
    },
  });
}

export function useRemoveAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.account.removeAddress(id),
    onSuccess: (data, id) => {
      queryClient.setQueryData(qk.addresses, data);
      const settings = useSettingsStore.getState();
      if (settings.deliveryAddressId === id) settings.setDelivery(settings.deliveryCountry, undefined);
      toast.success('Address removed');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function usePaymentMethods() {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.paymentMethods, queryFn: () => api.account.paymentMethods(), enabled: authed });
}

export function useAddPaymentMethod() {
  return useListMutation(
    qk.paymentMethods,
    (input: { type: PaymentMethodType; label: string; detail: string; country: CountryCode }) => api.account.addPaymentMethod(input),
    'Payment method saved',
  );
}

export function useRemovePaymentMethod() {
  return useListMutation(qk.paymentMethods, (id: string) => api.account.removePaymentMethod(id), 'Payment method removed');
}

export function useSetDefaultPaymentMethod() {
  return useListMutation(qk.paymentMethods, (id: string) => api.account.setDefaultPaymentMethod(id), 'Default payment method updated');
}

export function useCoupons() {
  return useQuery({ queryKey: qk.coupons, queryFn: () => api.account.coupons(), staleTime: 5 * 60_000 });
}

export function useMyReviews() {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.myReviews, queryFn: () => api.reviews.mine(), enabled: authed });
}

export function useCreateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateReviewInput) => api.reviews.create(input),
    onSuccess: (review) => {
      toast.success('Thanks - your review is live');
      void queryClient.invalidateQueries({ queryKey: qk.myReviews });
      void queryClient.invalidateQueries({ queryKey: qk.orders });
      void queryClient.invalidateQueries({ queryKey: qk.product(review.productId) });
    },
  });
}

export function useFaqs() {
  return useQuery({ queryKey: qk.faqs, queryFn: () => api.support.faqs(), staleTime: 10 * 60_000 });
}

export function useSupportThread() {
  return useQuery({ queryKey: qk.supportThread, queryFn: () => api.support.thread(), refetchInterval: CHAT_POLL_MS, staleTime: 0 });
}

export function useSendSupportMessage() {
  return useListMutation<string, ChatMessage[]>(qk.supportThread, (text) => api.support.send(text));
}

export function useSellerProfile(sellerId: string) {
  return useQuery({ queryKey: qk.seller(sellerId), queryFn: () => api.sellers.profile(sellerId), enabled: Boolean(sellerId) });
}

/** Optimistic follow / unfollow with rollback. */
export function useFollowSeller(sellerId: string) {
  const queryClient = useQueryClient();
  const key = qk.seller(sellerId);
  return useMutation({
    mutationFn: (following: boolean) => api.sellers.setFollowing(sellerId, following),
    onMutate: async (following) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SellerProfile>(key);
      if (previous) {
        queryClient.setQueryData<SellerProfile>(key, {
          ...previous,
          following,
          seller: { ...previous.seller, followers: previous.seller.followers + (following ? 1 : -1) },
        });
      }
      return { previous };
    },
    onError: (error, _v, context) => {
      queryClient.setQueryData(key, context?.previous);
      toast.error(errorMessage(error));
    },
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
}

export function useSellerThread(sellerId: string) {
  const authed = useIsAuthenticated();
  return useQuery({ queryKey: qk.sellerThread(sellerId), queryFn: () => api.sellers.thread(sellerId), enabled: authed && Boolean(sellerId), refetchInterval: CHAT_POLL_MS, staleTime: 0 });
}

export function useSendSellerMessage(sellerId: string) {
  return useListMutation<string, ChatMessage[]>(qk.sellerThread(sellerId), (text) => api.sellers.sendMessage(sellerId, text));
}

export function useResetDemoData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.dev.reset(),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success('Demo data reset to the original seed');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
