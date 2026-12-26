import { commerceConfig, mockNetworkConfig } from '@/config/commerce';
import { PAYMENT_META } from '@/config/countries';
import { ApiError } from '@/services/api/errors';
import type { CartApi, NotificationApi, OrderApi, WishlistApi } from '@/services/api/types';
import { useDevStore } from '@/store/devStore';
import type { CartItem, CartView, Order, OrderShipment, PlaceOrderInput, WishlistLine } from '@/types';
import { uid } from '@/utils/format';
import { formatMoney } from '@/utils/money';
import { canCancelOrder, canReturnOrder, nextStatus, statusFlow, statusLabel } from '@/utils/orderStatus';
import { quoteCart, shipmentTitle, stockOf, unitPriceOf } from '@/utils/pricing';

import {
  cartLines, cartOf, createOrder, currentUser, findCoupon, findProduct, GUEST_ID, mustFindProduct, ownerId, pushNotification, requireUser,
  type Db, type DbCart,
} from '../db';
import { request } from '../network';

const MAX_QTY = commerceConfig.orders.maxQuantityPerLine;

function view(db: Db, cart: DbCart): CartView {
  return { items: cartLines(db, cart), coupon: findCoupon(cart.couponCode) };
}

const lineKey = (productId: string, variantId?: string) => (variantId ? `${productId}:${variantId}` : productId);

function addToCart(db: Db, cart: DbCart, productId: string, variantId: string | undefined, quantity: number): void {
  const product = mustFindProduct(db, productId);
  if (product.variants?.length && !product.variants.some((v) => v.id === variantId)) {
    throw new ApiError('VALIDATION', `Choose a ${product.variantName?.toLowerCase() ?? 'option'} first.`);
  }
  const stock = stockOf(product, variantId);
  if (stock <= 0) throw new ApiError('OUT_OF_STOCK', 'Sorry, this item has just sold out.');
  const key = lineKey(productId, variantId);
  const existing = cart.items.find((i) => i.key === key);
  const wanted = (existing?.savedForLater ? 0 : (existing?.quantity ?? 0)) + quantity;
  const allowed = Math.min(stock, MAX_QTY);
  if (wanted > allowed) {
    throw new ApiError('OUT_OF_STOCK', stock < MAX_QTY ? `Only ${stock} left in stock.` : `You can buy up to ${MAX_QTY} of this item per order.`);
  }
  if (existing) {
    existing.quantity = wanted;
    existing.savedForLater = false;
    existing.selected = true;
  } else {
    cart.items.unshift({ key, productId, variantId, quantity, selected: true, savedForLater: false, priceAtAdd: unitPriceOf(product, variantId), addedAt: new Date().toISOString() });
  }
}

export const cartApi: CartApi = {
  get: () => request((db) => view(db, cartOf(db, ownerId(db)))),

  add: ({ productId, variantId, quantity }) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        addToCart(db, cart, productId, variantId, quantity);
        return view(db, cart);
      },
      { write: true },
    ),

  update: (key, patch) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        const item = cart.items.find((i) => i.key === key);
        if (!item) throw new ApiError('NOT_FOUND', 'That item is no longer in your cart.');
        if (patch.quantity !== undefined) {
          const product = mustFindProduct(db, item.productId);
          const stock = stockOf(product, item.variantId);
          if (patch.quantity < 1) throw new ApiError('VALIDATION', 'Quantity must be at least 1.');
          if (patch.quantity > MAX_QTY) throw new ApiError('VALIDATION', `You can buy up to ${MAX_QTY} of this item per order.`);
          if (patch.quantity > stock && patch.quantity > item.quantity) throw new ApiError('OUT_OF_STOCK', `Only ${stock} left in stock.`);
          item.quantity = patch.quantity;
        }
        if (patch.selected !== undefined) item.selected = patch.selected;
        if (patch.savedForLater !== undefined) {
          item.savedForLater = patch.savedForLater;
          item.selected = true;
        }
        return view(db, cart);
      },
      { write: true },
    ),

  remove: (key) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        cart.items = cart.items.filter((i) => i.key !== key);
        return view(db, cart);
      },
      { write: true },
    ),

  restore: (item: CartItem) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        if (!cart.items.some((i) => i.key === item.key) && findProduct(db, item.productId)) {
          const { key, productId, variantId, quantity, selected, savedForLater, priceAtAdd, addedAt } = item;
          cart.items.unshift({ key, productId, variantId, quantity, selected, savedForLater, priceAtAdd, addedAt });
        }
        return view(db, cart);
      },
      { write: true },
    ),

  selectAll: (selected) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        cart.items.forEach((i) => {
          if (!i.savedForLater) i.selected = selected;
        });
        return view(db, cart);
      },
      { write: true },
    ),

  applyCoupon: (code, { currency, deliveryCountry }) =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        const coupon = findCoupon(code);
        if (!coupon) throw new ApiError('COUPON_INVALID', `“${code.trim().toUpperCase()}” is not a valid code.`);
        const quote = quoteCart({ lines: cartLines(db, cart), destination: deliveryCountry, currency, coupon });
        if (quote.coupon.state === 'invalid') throw new ApiError('COUPON_INVALID', quote.coupon.message);
        cart.couponCode = coupon.code;
        return view(db, cart);
      },
      { write: true },
    ),

  removeCoupon: () =>
    request(
      (db) => {
        const cart = cartOf(db, ownerId(db));
        cart.couponCode = undefined;
        return view(db, cart);
      },
      { write: true },
    ),

  mergeGuest: () =>
    request(
      (db) => {
        const user = requireUser(db);
        const guest = cartOf(db, GUEST_ID);
        const mine = cartOf(db, user.id);
        guest.items.forEach((g) => {
          const product = findProduct(db, g.productId);
          if (!product) return;
          const existing = mine.items.find((i) => i.key === g.key);
          const cap = Math.max(Math.min(stockOf(product, g.variantId), MAX_QTY), 1);
          if (existing) {
            existing.quantity = Math.min(existing.quantity + g.quantity, cap);
            existing.savedForLater = existing.savedForLater && g.savedForLater;
          } else {
            mine.items.unshift({ ...g, quantity: Math.min(g.quantity, cap) });
          }
        });
        mine.couponCode ??= guest.couponCode;
        db.carts[GUEST_ID] = { items: [] };
        const wishes = (db.wishlists[user.id] ??= []);
        (db.wishlists[GUEST_ID] ?? []).forEach((w) => {
          if (!wishes.some((x) => x.productId === w.productId)) wishes.unshift(w);
        });
        db.wishlists[GUEST_ID] = [];
        return view(db, mine);
      },
      { write: true },
    ),
};

function wishlistLines(db: Db, owner: string): WishlistLine[] {
  return (db.wishlists[owner] ?? []).flatMap((entry) => {
    const product = findProduct(db, entry.productId);
    return product ? [{ ...entry, product }] : [];
  });
}

export const wishlistApi: WishlistApi = {
  get: () => request((db) => wishlistLines(db, ownerId(db))),
  set: (productId, wished) =>
    request(
      (db) => {
        const owner = ownerId(db);
        const product = mustFindProduct(db, productId);
        const list = (db.wishlists[owner] ?? []).filter((w) => w.productId !== productId);
        if (wished) list.unshift({ productId, priceAtAdd: product.price, addedAt: new Date().toISOString() });
        db.wishlists[owner] = list;
        return wishlistLines(db, owner);
      },
      { write: true },
    ),
};

/* ---------- orders ---------- */

function advanceShipment(db: Db, order: Order, shipment: OrderShipment, at: Date): boolean {
  const next = nextStatus(shipment);
  if (!next) return false;
  shipment.status = next;
  shipment.history.push({ status: next, at: at.toISOString() });
  const step = statusFlow(shipment.routeType, shipment.method).find((s) => s.status === next);
  pushNotification(db, {
    userId: order.userId,
    type: 'order',
    title: `${statusLabel(next)} · ${order.number}`,
    body: `${shipmentTitle(shipment.origin, shipment.destination)}: ${step?.description ?? statusLabel(next)}.`,
    link: `/order/${order.id}`,
    createdAt: at.toISOString(),
  });
  return true;
}

/**
 * Stands in for the backend's fulfilment workers: every `autoAdvanceMs` a live shipment moves
 * one status forward and the shopper gets a notification. Runs whenever orders or
 * notifications are read, catching up on anything that became due while the app was closed.
 */
export function tick(db: Db): boolean {
  const now = Date.now();
  const every = commerceConfig.orders.autoAdvanceMs;
  let changed = false;
  db.orders.forEach((order) => {
    if (order.cancelledAt) return;
    order.shipments.forEach((shipment) => {
      if (!shipment.autoAdvance) return;
      let last = new Date(shipment.history[shipment.history.length - 1]?.at ?? order.createdAt).getTime();
      while (now - last >= every) {
        if (!advanceShipment(db, order, shipment, new Date(last + every))) break;
        last += every;
        changed = true;
      }
    });
    const ret = order.returnRequest;
    if (ret && ret.status !== 'refunded' && order.shipments.some((s) => s.autoAdvance)) {
      const age = now - new Date(ret.createdAt).getTime();
      const target = age >= every * 2 ? 'refunded' : age >= every ? 'approved' : 'requested';
      if (target !== ret.status) {
        ret.status = target;
        if (target === 'refunded') order.payment.status = 'refunded';
        pushNotification(db, {
          userId: order.userId,
          type: 'order',
          title: target === 'approved' ? `Return approved · ${order.number}` : `Refund sent · ${order.number}`,
          body: target === 'approved' ? 'Your return has been approved. A courier will contact you to collect it.' : `${formatMoney(ret.refundAmount, order.currency)} is on its way back to your ${order.payment.label}.`,
          link: `/order/${order.id}`,
        });
        changed = true;
      }
    }
  });
  return changed;
}

function myOrder(db: Db, id: string): Order {
  const user = requireUser(db);
  const order = db.orders.find((o) => o.id === id && o.userId === user.id);
  if (!order) throw new ApiError('NOT_FOUND', 'We could not find that order.');
  return order;
}

const inFlight = new Map<string, Promise<Order>>();

function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const isMomo = PAYMENT_META[input.payment.type].kind === 'momo';
  return request(
    (db) => {
      const user = requireUser(db);
      const existingId = db.idempotency[input.idempotencyKey];
      const existing = existingId ? db.orders.find((o) => o.id === existingId) : undefined;
      if (existing) return existing;

      const address = (db.addresses[user.id] ?? []).find((a) => a.id === input.addressId);
      if (!address) throw new ApiError('VALIDATION', 'Choose a delivery address.');
      const cart = cartOf(db, user.id);
      const coupon = findCoupon(cart.couponCode);
      // Server-side re-validation with the same pure pricing engine the client used.
      const quote = quoteCart({ lines: cartLines(db, cart), destination: address.country, currency: input.currency, coupon, methods: input.methods });
      if (quote.restrictedLines.length) {
        throw new ApiError('RESTRICTED', `${quote.restrictedLines[0].title} cannot be delivered to this address. Remove it to continue.`);
      }
      if (quote.unavailableLines.length || quote.shipments.some((s) => s.lines.some((l) => l.exceedsStock))) {
        throw new ApiError('OUT_OF_STOCK', 'Some items are no longer available in the quantity you chose. Please review your cart.');
      }
      if (!quote.shipments.length) throw new ApiError('VALIDATION', 'Your cart is empty.');
      if (coupon && quote.coupon.state === 'invalid') throw new ApiError('COUPON_INVALID', quote.coupon.message);
      if (quote.total !== input.expectedTotal) {
        throw new ApiError('TOTAL_CHANGED', `Your total has changed to ${formatMoney(quote.total, quote.currency)}. Please review and confirm again.`);
      }
      if (useDevStore.getState().paymentFailure) {
        throw new ApiError('PAYMENT_FAILED', isMomo ? 'The Mobile Money request was declined or timed out. You have not been charged.' : 'Your payment was declined. You have not been charged.');
      }

      const order = createOrder(db, { userId: user.id, quote, address, payment: input.payment, couponCode: quote.coupon.state === 'applied' ? coupon?.code : undefined, autoAdvance: true });
      order.items.forEach((item) => {
        const product = mustFindProduct(db, item.productId);
        const key = item.variantId ? `${item.productId}:${item.variantId}` : item.productId;
        db.stock[key] = Math.max(stockOf(product, item.variantId) - item.quantity, 0);
      });
      const bought = new Set(order.items.map((i) => i.key));
      cart.items = cart.items.filter((i) => !bought.has(i.key));
      cart.couponCode = undefined;
      db.idempotency[input.idempotencyKey] = order.id;
      pushNotification(db, {
        userId: user.id,
        type: 'order',
        title: `Order placed · ${order.number}`,
        body: `We have your order of ${formatMoney(order.totals.total, order.currency)}${order.shipments.length > 1 ? `, split into ${order.shipments.length} shipments` : ''}.`,
        link: `/order/${order.id}`,
      });
      return order;
    },
    { write: true, extraDelayMs: isMomo ? mockNetworkConfig.momoApprovalMs : 0 },
  );
}

export const orderApi: OrderApi = {
  list: () =>
    request(
      (db) => {
        const user = requireUser(db);
        tick(db);
        return db.orders.filter((o) => o.userId === user.id);
      },
      { write: true },
    ),

  get: (id) =>
    request(
      (db) => {
        tick(db);
        return myOrder(db, id);
      },
      { write: true },
    ),

  place: (input) => {
    // Duplicate-submission guard: a second call with the same key joins the first request.
    const pending = inFlight.get(input.idempotencyKey);
    if (pending) return pending;
    const promise = placeOrder(input).finally(() => inFlight.delete(input.idempotencyKey));
    inFlight.set(input.idempotencyKey, promise);
    return promise;
  },

  cancel: (id, reason) =>
    request(
      (db) => {
        const order = myOrder(db, id);
        if (!canCancelOrder(order)) throw new ApiError('NOT_ALLOWED', 'This order has already been packed or dispatched and can no longer be cancelled.');
        const at = new Date().toISOString();
        order.cancelledAt = at;
        order.cancelReason = reason;
        order.payment.status = 'refunded';
        order.shipments.forEach((s) => {
          s.status = 'cancelled';
          s.history.push({ status: 'cancelled', at });
        });
        order.items.forEach((item) => {
          const product = findProduct(db, item.productId);
          if (!product) return;
          const key = item.variantId ? `${item.productId}:${item.variantId}` : item.productId;
          db.stock[key] = stockOf(product, item.variantId) + item.quantity;
        });
        pushNotification(db, { userId: order.userId, type: 'order', title: `Order cancelled · ${order.number}`, body: `${formatMoney(order.totals.total, order.currency)} will be refunded to your ${order.payment.label}.`, link: `/order/${order.id}` });
        return order;
      },
      { write: true },
    ),

  requestReturn: (id, input) =>
    request(
      (db) => {
        const order = myOrder(db, id);
        if (!canReturnOrder(order)) throw new ApiError('NOT_ALLOWED', 'This order is not eligible for a return.');
        order.returnRequest = {
          id: uid('ret'),
          reason: input.reason,
          details: input.details.trim(),
          photos: input.photos,
          itemKeys: order.items.map((i) => i.key),
          status: 'requested',
          createdAt: new Date().toISOString(),
          refundAmount: order.totals.total,
        };
        // Let the mock fulfilment worker walk the return through approval and refund.
        order.shipments.forEach((s) => {
          s.autoAdvance = true;
        });
        pushNotification(db, { userId: order.userId, type: 'order', title: `Return requested · ${order.number}`, body: 'We have your request and will reply within one working day.', link: `/order/${order.id}` });
        return order;
      },
      { write: true },
    ),

  reorder: (id) =>
    request(
      (db) => {
        const order = myOrder(db, id);
        const cart = cartOf(db, order.userId);
        let added = 0;
        let skipped = 0;
        order.items.forEach((item) => {
          try {
            addToCart(db, cart, item.productId, item.variantId, item.quantity);
            added += 1;
          } catch {
            skipped += 1;
          }
        });
        return { cart: view(db, cart), added, skipped };
      },
      { write: true },
    ),
};

export const notificationApi: NotificationApi = {
  list: () =>
    request(
      (db) => {
        const user = currentUser(db);
        if (!user) return [];
        tick(db);
        return db.notifications.filter((n) => n.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      { write: true },
    ),
  markRead: (id) =>
    request(
      (db) => {
        const user = requireUser(db);
        db.notifications.forEach((n) => {
          if (n.id === id && n.userId === user.id) n.read = true;
        });
        return db.notifications.filter((n) => n.userId === user.id);
      },
      { write: true },
    ),
  markAllRead: () =>
    request(
      (db) => {
        const user = requireUser(db);
        db.notifications.forEach((n) => {
          if (n.userId === user.id) n.read = true;
        });
        return db.notifications.filter((n) => n.userId === user.id);
      },
      { write: true },
    ),
};

/** Dev menu: push every live shipment of an order one step forward right now. */
export function devAdvanceOrder(db: Db, orderId: string): Order {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) throw new ApiError('NOT_FOUND', 'Order not found.');
  if (order.cancelledAt) throw new ApiError('NOT_ALLOWED', 'Cancelled orders cannot be advanced.');
  const now = new Date();
  const moved = order.shipments.map((s) => advanceShipment(db, order, s, now)).some(Boolean);
  if (!moved) throw new ApiError('NOT_ALLOWED', 'Every shipment in this order is already complete.');
  return order;
}
