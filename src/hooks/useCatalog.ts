import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, errorMessage } from '@/services/api';
import { useCurrency, useDeliveryCountry } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import type { OriginFilter, ProductQuery } from '@/types';

import { qk } from './queryClient';

export function useHomeFeed(origin: OriginFilter) {
  const deliveryCountry = useDeliveryCountry();
  return useQuery({
    queryKey: qk.home(origin, deliveryCountry),
    queryFn: () => api.catalog.home({ origin, deliveryCountry }),
    placeholderData: keepPreviousData,
  });
}

export function useCategories() {
  return useQuery({ queryKey: qk.categories, queryFn: () => api.catalog.categories(), staleTime: 10 * 60_000 });
}

export type ProductFilters = Omit<ProductQuery, 'page' | 'pageSize' | 'currency' | 'deliveryCountry'>;

/** Server-side paginated, filtered and sorted product listing with infinite scroll. */
export function useProductSearch(filters: ProductFilters, enabled = true) {
  const currency = useCurrency();
  const deliveryCountry = useDeliveryCountry();
  const query = { ...filters, currency, deliveryCountry };
  return useInfiniteQuery({
    queryKey: qk.products(query),
    queryFn: ({ pageParam }) => api.catalog.products({ ...query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled,
  });
}

export function useProduct(id: string) {
  return useQuery({ queryKey: qk.product(id), queryFn: () => api.catalog.product(id), enabled: Boolean(id) });
}

export function useProductsByIds(ids: string[]) {
  return useQuery({
    queryKey: qk.productsByIds(ids),
    queryFn: () => api.catalog.productsByIds(ids),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useSuggestions(term: string) {
  const t = term.trim();
  return useQuery({ queryKey: qk.suggestions(t), queryFn: () => api.catalog.suggestions(t), enabled: t.length >= 2, staleTime: 5 * 60_000 });
}

export function usePopularSearches() {
  return useQuery({ queryKey: qk.popular, queryFn: () => api.catalog.popularSearches(), staleTime: 10 * 60_000 });
}

export function useBrands() {
  return useQuery({ queryKey: qk.brands, queryFn: () => api.catalog.brands(), staleTime: 10 * 60_000 });
}

export function useAskQuestion(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (question: string) => api.catalog.askQuestion(productId, question),
    onSuccess: () => {
      toast.success('Question sent to the seller');
      return queryClient.invalidateQueries({ queryKey: qk.product(productId) });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
