import { QueryClient } from '@tanstack/react-query';

import { isApiError } from '@/services/api/errors';

/**
 * networkMode 'always' lets failed requests surface as errors (with the offline variant of
 * ErrorState) instead of pausing forever - cached data keeps rendering underneath.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !isApiError(error) && failureCount < 2,
      },
      mutations: { networkMode: 'always', retry: false },
    },
  });
}

/** Every key under `me` is scoped to the current session and is reset on login / logout. */
export const qk = {
  me: ['me'] as const,
  cart: ['me', 'cart'] as const,
  wishlist: ['me', 'wishlist'] as const,
  orders: ['me', 'orders'] as const,
  order: (id: string) => ['me', 'orders', id] as const,
  notifications: ['me', 'notifications'] as const,
  addresses: ['me', 'addresses'] as const,
  paymentMethods: ['me', 'paymentMethods'] as const,
  myReviews: ['me', 'reviews'] as const,
  supportThread: ['me', 'supportThread'] as const,
  sellerThread: (id: string) => ['me', 'sellerThread', id] as const,
  seller: (id: string) => ['me', 'seller', id] as const,
  home: (origin: string, delivery: string) => ['catalog', 'home', origin, delivery] as const,
  categories: ['catalog', 'categories'] as const,
  products: (query: object) => ['catalog', 'products', query] as const,
  product: (id: string) => ['catalog', 'product', id] as const,
  productsByIds: (ids: string[]) => ['catalog', 'byIds', ids] as const,
  suggestions: (term: string) => ['catalog', 'suggestions', term] as const,
  popular: ['catalog', 'popular'] as const,
  brands: ['catalog', 'brands'] as const,
  coupons: ['coupons'] as const,
  faqs: ['faqs'] as const,
};
