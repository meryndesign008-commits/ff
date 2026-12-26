import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { api, errorMessage } from '@/services/api';
import { useCheckoutStore } from '@/store/checkoutStore';
import { useCurrency, useDeliveryCountry } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import type { CartItem, CartLine, CartView, Product, WishlistLine } from '@/types';
import { haptics } from '@/utils/haptics';
import { quoteCart, unitPriceOf, type CartQuote } from '@/utils/pricing';

import { qk } from './queryClient';

const CART_MUTATION = ['cart-mutation'];

export function useCart() {
  return useQuery({ queryKey: qk.cart, queryFn: () => api.cart.get() });
}

/** Number shown on the cart tab badge. */
export function useCartCount(): number {
  const { data } = useCart();
  return useMemo(() => (data?.items ?? []).filter((i) => !i.savedForLater).reduce((sum, i) => sum + i.quantity, 0), [data]);
}

/**
 * Live quote for the cart: recalculated synchronously whenever the cart, delivery country,
 * display currency or chosen shipping methods change.
 */
export function useCartQuote(): CartQuote {
  const { data } = useCart();
  const destination = useDeliveryCountry();
  const currency = useCurrency();
  const methods = useCheckoutStore((s) => s.methods);
  return useMemo(
    () => quoteCart({ lines: data?.items ?? [], destination, currency, coupon: data?.coupon, methods }),
    [data, destination, currency, methods],
  );
}

/** Optimistic cart mutation with automatic rollback (and an error toast) when the server rejects it. */
function useCartMutation<V>(mutationFn: (variables: V) => Promise<CartView>, optimistic?: (cart: CartView, variables: V) => CartView) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: CART_MUTATION,
    mutationFn,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: qk.cart });
      const previous = queryClient.getQueryData<CartView>(qk.cart);
      if (previous && optimistic) queryClient.setQueryData<CartView>(qk.cart, optimistic(previous, variables));
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(qk.cart, context.previous);
      toast.error(errorMessage(error));
    },
    onSuccess: (data) => {
      // Only trust the server snapshot when no newer optimistic update is still in flight.
      if (queryClient.isMutating({ mutationKey: CART_MUTATION }) <= 1) queryClient.setQueryData(qk.cart, data);
    },
  });
}

const patchLine = (cart: CartView, key: string, patch: Partial<CartLine>): CartView => ({
  ...cart,
  items: cart.items.map((i) => (i.key === key ? { ...i, ...patch } : i)),
});

export function useAddToCart() {
  return useCartMutation(
    ({ product, variantId, quantity }: { product: Product; variantId?: string; quantity: number }) =>
      api.cart.add({ productId: product.id, variantId, quantity }),
    (cart, { product, variantId, quantity }) => {
      const key = variantId ? `${product.id}:${variantId}` : product.id;
      const existing = cart.items.find((i) => i.key === key);
      if (existing) return patchLine(cart, key, { quantity: (existing.savedForLater ? 0 : existing.quantity) + quantity, savedForLater: false, selected: true });
      const line: CartLine = {
        key, productId: product.id, variantId, quantity, selected: true, savedForLater: false,
        priceAtAdd: unitPriceOf(product, variantId), addedAt: new Date().toISOString(), product,
      };
      return { ...cart, items: [line, ...cart.items] };
    },
  );
}

export function useUpdateCartLine() {
  return useCartMutation(
    ({ key, ...patch }: { key: string } & Partial<Pick<CartItem, 'quantity' | 'selected' | 'savedForLater'>>) => api.cart.update(key, patch),
    (cart, { key, ...patch }) => patchLine(cart, key, patch.savedForLater !== undefined ? { ...patch, selected: true } : patch),
  );
}

export function useSelectAll() {
  return useCartMutation(
    (selected: boolean) => api.cart.selectAll(selected),
    (cart, selected) => ({ ...cart, items: cart.items.map((i) => (i.savedForLater ? i : { ...i, selected })) }),
  );
}

function useRestoreCartLine() {
  return useCartMutation(
    (line: CartLine) => {
      const { product: _product, ...item } = line;
      return api.cart.restore(item);
    },
    (cart, line) => (cart.items.some((i) => i.key === line.key) ? cart : { ...cart, items: [line, ...cart.items] }),
  );
}

/** Removes a line immediately and offers "Undo" in a toast. */
export function useRemoveCartLine() {
  const restore = useRestoreCartLine();
  const remove = useCartMutation(
    (line: CartLine) => api.cart.remove(line.key),
    (cart, line) => ({ ...cart, items: cart.items.filter((i) => i.key !== line.key) }),
  );
  return {
    ...remove,
    removeWithUndo: (line: CartLine) => {
      haptics.warning();
      remove.mutate(line, {
        onSuccess: () => toast.action('Removed from cart', 'Undo', () => restore.mutate(line)),
      });
    },
  };
}

export function useApplyCoupon() {
  const queryClient = useQueryClient();
  const currency = useCurrency();
  const deliveryCountry = useDeliveryCountry();
  return useMutation({
    mutationFn: (code: string) => api.cart.applyCoupon(code, { currency, deliveryCountry }),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.cart, data);
      haptics.success();
    },
  });
}

export function useRemoveCoupon() {
  return useCartMutation(
    (_: void) => api.cart.removeCoupon(),
    (cart) => ({ ...cart, coupon: undefined }),
  );
}

/* ---------- wishlist ---------- */

export function useWishlist() {
  return useQuery({ queryKey: qk.wishlist, queryFn: () => api.wishlist.get() });
}

export function useIsWished(productId: string): boolean {
  const { data } = useQuery({
    queryKey: qk.wishlist,
    queryFn: () => api.wishlist.get(),
    select: (lines: WishlistLine[]) => lines.some((l) => l.productId === productId),
  });
  return Boolean(data);
}

/** Optimistic wishlist toggle with rollback. */
export function useToggleWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ product, wished }: { product: Product; wished: boolean }) => api.wishlist.set(product.id, wished),
    onMutate: async ({ product, wished }) => {
      await queryClient.cancelQueries({ queryKey: qk.wishlist });
      const previous = queryClient.getQueryData<WishlistLine[]>(qk.wishlist);
      const without = (previous ?? []).filter((l) => l.productId !== product.id);
      queryClient.setQueryData<WishlistLine[]>(
        qk.wishlist,
        wished ? [{ productId: product.id, priceAtAdd: product.price, addedAt: new Date().toISOString(), product }, ...without] : without,
      );
      haptics.tap();
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(qk.wishlist, context?.previous);
      toast.error(`Couldn’t update your wishlist. ${errorMessage(error)}`);
    },
    onSuccess: (data) => queryClient.setQueryData(qk.wishlist, data),
  });
}
