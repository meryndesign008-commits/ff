import { commerceConfig } from '@/config/commerce';
import { ApiError } from '@/services/api/errors';
import { getSessionToken } from '@/services/api/session';
import type {
  Address, AppNotification, CartItem, CartLine, ChatMessage, CountryCode, CurrencyCode, Order, OrderShipment, PaymentSelection,
  Product, Question, ReturnStatus, Review, SavedPaymentMethod, ShipmentStatus, ShippingMethod, User, WishlistEntry,
} from '@/types';
import { addDays, uid } from '@/utils/format';
import { currencyForCountry } from '@/utils/money';
import { statusFlow } from '@/utils/orderStatus';
import { quoteCart, unitPriceOf, type CartQuote } from '@/utils/pricing';
import { jsonStorage } from '@/utils/storage';

import { COUPONS, SEED_PRODUCTS, SELLERS, type SeedProduct } from './seed/catalog';
import { SEED_REVIEWS } from './seed/reviews';

const DB_KEY = 'sb.mockdb.v1';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface DbUser extends User {
  password: string;
  provider: 'password' | 'google' | 'apple';
}

export interface DbCart {
  items: CartItem[];
  couponCode?: string;
}

export interface Db {
  users: DbUser[];
  pendingSignups: { id: string; user: DbUser; code: string }[];
  resetCodes: Record<string, string>;
  carts: Record<string, DbCart>;
  wishlists: Record<string, WishlistEntry[]>;
  addresses: Record<string, Address[]>;
  paymentMethods: Record<string, SavedPaymentMethod[]>;
  orders: Order[];
  reviews: Review[];
  questions: Question[];
  notifications: AppNotification[];
  follows: Record<string, string[]>;
  sellerThreads: Record<string, ChatMessage[]>;
  supportThreads: Record<string, ChatMessage[]>;
  /** Live stock overrides keyed by productId or productId:variantId. */
  stock: Record<string, number>;
  /** idempotencyKey -> orderId */
  idempotency: Record<string, string>;
  orderSeq: number;
}

export const GUEST_ID = 'guest';

/* ---------- catalogue helpers (static seed + live overlays) ---------- */

const BASE_RATING: Record<string, { sum: number; count: number }> = {};
SEED_REVIEWS.forEach((r) => {
  const entry = (BASE_RATING[r.productId] ??= { sum: 0, count: 0 });
  entry.sum += r.rating;
  entry.count += 1;
});

export function liveProduct(db: Db, seed: SeedProduct): Product {
  const { reviewQuality: _q, seedReviewCount: _n, ...product } = seed;
  const base = BASE_RATING[seed.id] ?? { sum: 0, count: 0 };
  const extra = db.reviews.filter((r) => r.productId === seed.id);
  const count = base.count + extra.length;
  const sum = base.sum + extra.reduce((s, r) => s + r.rating, 0);
  const variants = product.variants?.map((v) => ({ ...v, stock: db.stock[`${seed.id}:${v.id}`] ?? v.stock }));
  return {
    ...product,
    variants,
    stock: variants ? variants.reduce((s, v) => s + v.stock, 0) : (db.stock[seed.id] ?? product.stock),
    rating: count ? Math.round((sum / count) * 10) / 10 : 0,
    reviewCount: count,
  };
}

export function allProducts(db: Db): Product[] {
  return SEED_PRODUCTS.map((p) => liveProduct(db, p));
}

export function findProduct(db: Db, id: string): Product | undefined {
  const seed = SEED_PRODUCTS.find((p) => p.id === id);
  return seed ? liveProduct(db, seed) : undefined;
}

export function mustFindProduct(db: Db, id: string): Product {
  const product = findProduct(db, id);
  if (!product) throw new ApiError('NOT_FOUND', 'This product is no longer available.');
  return product;
}

export function sellerWithRating(db: Db, sellerId: string) {
  const seller = SELLERS.find((s) => s.id === sellerId);
  if (!seller) throw new ApiError('NOT_FOUND', 'Seller not found.');
  const products = allProducts(db).filter((p) => p.sellerId === sellerId && p.reviewCount > 0);
  const reviewCount = products.reduce((s, p) => s + p.reviewCount, 0);
  const rating = reviewCount ? products.reduce((s, p) => s + p.rating * p.reviewCount, 0) / reviewCount : 0;
  return { ...seller, rating: Math.round(rating * 10) / 10, reviewCount };
}

export function cartLines(db: Db, cart: DbCart): CartLine[] {
  return cart.items.flatMap((item) => {
    const product = findProduct(db, item.productId);
    return product ? [{ ...item, product }] : [];
  });
}

export function findCoupon(code?: string) {
  return code ? COUPONS.find((c) => c.code === code.trim().toUpperCase()) : undefined;
}

/* ---------- session helpers ---------- */

export const tokenFor = (userId: string) => `tok_${userId}`;

export function currentUser(db: Db): DbUser | undefined {
  const token = getSessionToken();
  if (!token?.startsWith('tok_')) return undefined;
  return db.users.find((u) => u.id === token.slice(4));
}

export function requireUser(db: Db): DbUser {
  const user = currentUser(db);
  if (!user) throw new ApiError('UNAUTHORIZED', 'Please sign in to continue.');
  return user;
}

export const ownerId = (db: Db): string => currentUser(db)?.id ?? GUEST_ID;

export function cartOf(db: Db, owner: string): DbCart {
  return (db.carts[owner] ??= { items: [] });
}

export function publicUser({ password: _p, provider: _pr, ...user }: DbUser): User {
  return user;
}

/* ---------- order factory (shared by seeding and order placement) ---------- */

export function pushNotification(db: Db, n: Omit<AppNotification, 'id' | 'read' | 'createdAt'> & { createdAt?: string; read?: boolean }) {
  db.notifications.unshift({ id: uid('ntf'), read: false, createdAt: new Date().toISOString(), ...n });
}

export interface CreateOrderInput {
  userId: string;
  quote: CartQuote;
  address: Address;
  payment: PaymentSelection;
  couponCode?: string;
  createdAt?: Date;
  autoAdvance: boolean;
}

export function createOrder(db: Db, { userId, quote, address, payment, couponCode, createdAt = new Date(), autoAdvance }: CreateOrderInput): Order {
  db.orderSeq += 1;
  const id = uid('ord');
  const iso = createdAt.toISOString();
  const shipments: OrderShipment[] = quote.shipments.map((s, i) => ({
    id: `${id}-s${i + 1}`,
    origin: s.origin,
    destination: s.destination,
    routeType: s.routeType,
    method: s.method,
    itemKeys: s.lines.map((l) => l.key),
    fee: s.fee,
    duties: s.duties,
    weightGrams: s.weightGrams,
    etaFrom: addDays(createdAt, s.selectedOption.etaMinDays).toISOString(),
    etaTo: addDays(createdAt, s.selectedOption.etaMaxDays).toISOString(),
    trackingNumber: `SB${s.origin}${String(100000 + db.orderSeq * 37 + i).slice(-6)}${s.destination}`,
    status: 'placed',
    history: [{ status: 'placed', at: iso }],
    autoAdvance,
  }));
  const order: Order = {
    id,
    number: `SB-${String(createdAt.getFullYear()).slice(2)}-${String(104000 + db.orderSeq * 13)}`,
    userId,
    createdAt: iso,
    currency: quote.currency,
    fx: { ...commerceConfig.fx, asOf: iso },
    items: quote.shipments.flatMap((s) =>
      s.lines.map((l) => ({
        key: l.key,
        productId: l.productId,
        variantId: l.variantId,
        variantLabel: l.variantLabel,
        title: l.title,
        image: l.image,
        origin: l.origin,
        sellerId: l.sellerId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        originalUnitPrice: { amount: l.originalUnitPrice, currency: l.originalCurrency },
        weightGrams: l.weightGrams,
        reviewed: false,
      })),
    ),
    shipments,
    totals: { subtotal: quote.subtotal, discount: quote.discount, shipping: quote.shipping, duties: quote.duties, total: quote.total },
    couponCode,
    address,
    payment: { ...payment, status: 'paid' },
  };
  db.orders.unshift(order);
  return order;
}

/* ---------- seed data ---------- */

function seedShipmentStatus(shipment: OrderShipment, status: ShipmentStatus, start: number, end: number) {
  const flow = statusFlow(shipment.routeType, shipment.method).map((s) => s.status);
  const index = Math.max(flow.indexOf(status), 0);
  const step = index > 0 ? (end - start) / index : 0;
  shipment.history = flow.slice(0, index + 1).map((s, i) => ({ status: s, at: new Date(start + step * i).toISOString() }));
  shipment.status = flow[index];
}

interface SeedOrderSpec {
  items: [productId: string, qty: number, variantId?: string][];
  daysAgo: number;
  statuses: Partial<Record<CountryCode, ShipmentStatus>>;
  methods?: Partial<Record<CountryCode, ShippingMethod>>;
  payment: PaymentSelection;
  cancelled?: boolean;
  returned?: ReturnStatus;
  coupon?: string;
}

function seedOrder(db: Db, user: DbUser, address: Address, currency: CurrencyCode, spec: SeedOrderSpec) {
  const now = Date.now();
  const createdAt = new Date(now - spec.daysAgo * DAY - 3 * HOUR);
  const lines: CartLine[] = spec.items.flatMap(([productId, quantity, variantId]) => {
    const product = findProduct(db, productId);
    if (!product) return [];
    const key = variantId ? `${productId}:${variantId}` : productId;
    return [{ key, productId, variantId, quantity, selected: true, savedForLater: false, priceAtAdd: unitPriceOf(product, variantId), addedAt: createdAt.toISOString(), product }];
  });
  const quote = quoteCart({ lines, destination: address.country, currency, methods: spec.methods, coupon: findCoupon(spec.coupon), now: createdAt });
  const order = createOrder(db, { userId: user.id, quote, address, payment: spec.payment, couponCode: spec.coupon, createdAt, autoAdvance: false });
  order.shipments.forEach((s) => {
    const status = spec.statuses[s.origin] ?? 'placed';
    seedShipmentStatus(s, status, createdAt.getTime(), Math.max(now - 2 * HOUR, createdAt.getTime() + HOUR));
  });
  if (spec.cancelled) {
    order.cancelledAt = new Date(createdAt.getTime() + 5 * HOUR).toISOString();
    order.cancelReason = 'Ordered by mistake';
    order.payment.status = 'refunded';
    order.shipments.forEach((s) => {
      s.status = 'cancelled';
      s.history.push({ status: 'cancelled', at: order.cancelledAt ?? order.createdAt });
    });
  }
  if (spec.returned) {
    order.returnRequest = {
      id: uid('ret'),
      reason: 'Item not as described',
      details: 'The colour is noticeably different from the product photos.',
      photos: [order.items[0]?.image ?? ''].filter(Boolean),
      itemKeys: order.items.map((i) => i.key),
      status: spec.returned,
      createdAt: new Date(now - DAY).toISOString(),
      refundAmount: order.totals.total,
    };
    if (spec.returned === 'refunded') order.payment.status = 'refunded';
  }
  return order;
}

const MOMO: PaymentSelection = { type: 'mtn_momo', label: 'MTN Mobile Money', detail: '••• ••• 4567' };
const VISA: PaymentSelection = { type: 'card', label: 'Visa', detail: '•••• 4242' };
const PAYPAL: PaymentSelection = { type: 'paypal', label: 'PayPal', detail: 'oliver@sankobridge.app' };

export function buildSeedDb(): Db {
  const now = Date.now();
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

  const ama: DbUser = { id: 'u-ama', name: 'Ama Owusu', email: 'ama@sankobridge.app', phone: '+233244123456', country: 'GH', createdAt: iso(400 * DAY), password: 'Akwaaba123', provider: 'password' };
  const oliver: DbUser = { id: 'u-oliver', name: 'Oliver Bennett', email: 'oliver@sankobridge.app', phone: '+447700900123', country: 'UK', createdAt: iso(300 * DAY), password: 'Cheerio123', provider: 'password' };

  const amaHome: Address = { id: 'adr-ama-home', country: 'GH', label: 'Home', fullName: 'Ama Owusu', phone: '+233244123456', region: 'Greater Accra', city: 'Accra', area: 'East Legon', landmark: 'A&C Mall, Jungle Avenue', ghanaPostGps: 'GA-183-8164', isDefault: true };
  const amaOffice: Address = { id: 'adr-ama-office', country: 'GH', label: 'Office', fullName: 'Ama Owusu', phone: '+233244123456', region: 'Ashanti', city: 'Kumasi', area: 'Adum', landmark: 'Opposite Kumasi City Mall', ghanaPostGps: 'AK-039-5028', isDefault: false };
  const amaLondon: Address = { id: 'adr-ama-london', country: 'UK', label: 'Kofi (London)', fullName: 'Kofi Owusu', phone: '+447911123456', line1: '14 Rye Lane', line2: 'Flat 3', town: 'London', county: 'Greater London', postcode: 'SE15 5BS', isDefault: false };
  const oliverHome: Address = { id: 'adr-oli-home', country: 'UK', label: 'Home', fullName: 'Oliver Bennett', phone: '+447700900123', line1: '27 Tib Street', line2: 'Apartment 12', town: 'Manchester', county: 'Greater Manchester', postcode: 'M4 1LX', isDefault: true };
  const oliverAccra: Address = { id: 'adr-oli-accra', country: 'GH', label: 'Abena (Accra)', fullName: 'Abena Bennett-Mensah', phone: '+233201234567', region: 'Greater Accra', city: 'Accra', area: 'Osu', landmark: 'Behind Koala Supermarket, Oxford Street', ghanaPostGps: 'GA-081-2743', isDefault: false };

  const db: Db = {
    users: [ama, oliver],
    pendingSignups: [],
    resetCodes: {},
    carts: {
      [GUEST_ID]: { items: [] },
      [ama.id]: {
        items: [
          { key: 'uk-headphones:v1', productId: 'uk-headphones', variantId: 'v1', quantity: 1, selected: true, savedForLater: false, priceAtAdd: 19900, addedAt: iso(2 * DAY) },
          { key: 'gh-shea-raw:v2', productId: 'gh-shea-raw', variantId: 'v2', quantity: 2, selected: true, savedForLater: false, priceAtAdd: 6500, addedAt: iso(DAY) },
          { key: 'uk-shortbread', productId: 'uk-shortbread', quantity: 1, selected: true, savedForLater: true, priceAtAdd: 1100, addedAt: iso(5 * DAY) },
        ],
      },
      [oliver.id]: { items: [] },
    },
    wishlists: {
      [GUEST_ID]: [],
      [ama.id]: [
        { productId: 'uk-runner-red', priceAtAdd: 10999, addedAt: iso(9 * DAY) },
        { productId: 'gh-kente-stole', priceAtAdd: 48000, addedAt: iso(6 * DAY) },
        { productId: 'uk-laptop', priceAtAdd: 99900, addedAt: iso(4 * DAY) },
        { productId: 'gh-hair-butter', priceAtAdd: 7500, addedAt: iso(3 * DAY) },
        { productId: 'uk-retro-high', priceAtAdd: 13999, addedAt: iso(DAY) },
      ],
      [oliver.id]: [
        { productId: 'gh-bolga-basket', priceAtAdd: 27000, addedAt: iso(7 * DAY) },
        { productId: 'gh-choc-dark', priceAtAdd: 9000, addedAt: iso(2 * DAY) },
      ],
    },
    addresses: { [ama.id]: [amaHome, amaOffice, amaLondon], [oliver.id]: [oliverHome, oliverAccra] },
    paymentMethods: {
      [ama.id]: [
        { id: 'pm-ama-momo', type: 'mtn_momo', label: 'MTN Mobile Money', detail: '••• ••• 4567', country: 'GH', isDefault: true },
        { id: 'pm-ama-visa', type: 'card', label: 'Visa', detail: '•••• 4242', country: 'GH', isDefault: false },
        { id: 'pm-ama-uk', type: 'card', label: 'Mastercard', detail: '•••• 5454', country: 'UK', isDefault: false },
      ],
      [oliver.id]: [
        { id: 'pm-oli-visa', type: 'card', label: 'Visa', detail: '•••• 4242', country: 'UK', isDefault: true },
        { id: 'pm-oli-paypal', type: 'paypal', label: 'PayPal', detail: 'oliver@sankobridge.app', country: 'UK', isDefault: false },
        { id: 'pm-oli-gh', type: 'card', label: 'Visa', detail: '•••• 4242', country: 'GH', isDefault: false },
      ],
    },
    orders: [],
    reviews: [],
    questions: [],
    notifications: [],
    follows: { [ama.id]: ['s-northern', 's-bonwire'], [oliver.id]: ['s-bolga'] },
    sellerThreads: {},
    supportThreads: {},
    stock: {},
    idempotency: {},
    orderSeq: 0,
  };

  // Ama (delivering to Ghana) has an order in every status of every flow. Oldest first so the newest ends up on top.
  const amaSpecs: SeedOrderSpec[] = [
    { items: [['uk-novel', 1]], daysAgo: 46, statuses: { UK: 'delivered' }, payment: VISA, returned: 'refunded' },
    { items: [['gh-ankara-dress', 1, 'v2']], daysAgo: 12, statuses: { GH: 'delivered' }, payment: MOMO, returned: 'requested' },
    { items: [['gh-solar-lantern', 1]], daysAgo: 30, statuses: { GH: 'placed' }, payment: MOMO, cancelled: true },
    { items: [['uk-court-white', 1, 'v3'], ['uk-breakfast-tea', 2]], daysAgo: 34, statuses: { UK: 'delivered' }, payment: MOMO, methods: { UK: 'air' }, coupon: 'AKWAABA10' },
    { items: [['gh-black-soap', 2], ['gh-jollof-spice', 3]], daysAgo: 20, statuses: { GH: 'delivered' }, payment: MOMO },
    { items: [['gh-bolga-basket', 1, 'v1']], daysAgo: 16, statuses: { GH: 'collected' }, methods: { GH: 'pickup' }, payment: VISA },
    { items: [['gh-led-bulbs', 1]], daysAgo: 2, statuses: { GH: 'ready_for_pickup' }, methods: { GH: 'pickup' }, payment: MOMO },
    { items: [['uk-earbuds', 1]], daysAgo: 8, statuses: { UK: 'out_for_delivery' }, payment: MOMO },
    { items: [['uk-air-fryer', 1]], daysAgo: 41, statuses: { UK: 'at_destination_hub' }, methods: { UK: 'sea' }, payment: VISA },
    { items: [['uk-skincare-trio', 1], ['uk-serum', 2]], daysAgo: 6, statuses: { UK: 'customs' }, payment: MOMO },
    { items: [['uk-runner-red', 1, 'v3'], ['gh-choc-dark', 2]], daysAgo: 4, statuses: { UK: 'in_transit', GH: 'out_for_delivery' }, payment: MOMO },
    { items: [['uk-casserole', 1]], daysAgo: 5, statuses: { UK: 'at_origin_hub' }, methods: { UK: 'sea' }, payment: VISA },
    { items: [['gh-blender', 1]], daysAgo: 1, statuses: { GH: 'packed' }, payment: MOMO },
    { items: [['uk-smartwatch', 1]], daysAgo: 1, statuses: { UK: 'confirmed' }, payment: MOMO },
    { items: [['uk-hoodie', 1, 'v2']], daysAgo: 0, statuses: { UK: 'placed' }, payment: VISA },
  ];
  amaSpecs.forEach((spec) => seedOrder(db, ama, amaHome, 'GHS', spec));

  const oliverSpecs: SeedOrderSpec[] = [
    { items: [['uk-tee-3pack', 1, 'v2']], daysAgo: 25, statuses: { UK: 'delivered' }, payment: VISA },
    { items: [['gh-print-shirt', 1, 'v3']], daysAgo: 18, statuses: { GH: 'placed' }, payment: PAYPAL, cancelled: true },
    { items: [['gh-stool', 1]], daysAgo: 22, statuses: { GH: 'in_transit' }, methods: { GH: 'sea' }, payment: VISA },
    { items: [['gh-shea-raw', 2, 'v2'], ['gh-black-soap', 1], ['uk-breakfast-tea', 1]], daysAgo: 3, statuses: { GH: 'at_origin_hub', UK: 'out_for_delivery' }, payment: PAYPAL },
    { items: [['gh-kente-stole', 1, 'v1']], daysAgo: 1, statuses: { GH: 'confirmed' }, payment: VISA },
  ];
  oliverSpecs.forEach((spec) => seedOrder(db, oliver, oliverHome, 'GBP', spec));

  const amaActive = db.orders.filter((o) => o.userId === ama.id && !o.cancelledAt);
  const note = (userId: string, type: AppNotification['type'], title: string, body: string, link: string, msAgo: number, read = false) =>
    pushNotification(db, { userId, type, title, body, link, createdAt: iso(msAgo), read });
  note(ama.id, 'promo', 'Harmattan skincare edit', 'Shea, cocoa butter and UK serums - up to 25% off this week.', '/search?category=beauty', 3 * DAY, true);
  note(ama.id, 'order', 'Out for delivery', `Order ${amaActive[7]?.number ?? ''} is with your courier in Accra.`, `/order/${amaActive[7]?.id ?? ''}`, 20 * HOUR, true);
  note(ama.id, 'price_drop', 'Price drop on your wishlist', 'UltraBook 14" is now £899 - £100 less than when you saved it.', '/product/uk-laptop', 9 * HOUR);
  note(ama.id, 'order', 'Customs clearance', `Order ${amaActive[5]?.number ?? ''} is being cleared at Kotoka. Duties are already paid.`, `/order/${amaActive[5]?.id ?? ''}`, 5 * HOUR);
  note(ama.id, 'promo', 'Flash deals are live', 'Trainers from Manchester and kente from Bonwire, for eight hours only.', '/search?deals=1', 2 * HOUR);
  note(ama.id, 'price_drop', 'AeroKnit trainers dropped', 'Now £84.99, down from £109.99. Sizes are going quickly.', '/product/uk-runner-red', HOUR);
  const oliverActive = db.orders.filter((o) => o.userId === oliver.id && !o.cancelledAt);
  note(oliver.id, 'promo', 'A taste of Ghana', 'Single-origin chocolate, shito and jollof spice shipped from Accra.', '/search?origin=GH&category=food', 2 * DAY, true);
  note(oliver.id, 'order', 'In transit by sea', `Order ${oliverActive[2]?.number ?? ''} has left Tema port.`, `/order/${oliverActive[2]?.id ?? ''}`, 8 * HOUR);
  note(oliver.id, 'price_drop', 'Bolga basket price drop', 'Now GH₵220, down from GH₵270 when you saved it.', '/product/gh-bolga-basket', 3 * HOUR);

  return db;
}

/* ---------- persistence ---------- */

let dbPromise: Promise<Db> | undefined;
let persistTimer: ReturnType<typeof setTimeout> | undefined;

export function getDb(): Promise<Db> {
  dbPromise ??= (async () => {
    const stored = await jsonStorage.get<Db>(DB_KEY);
    if (stored?.users?.length) return stored;
    const seeded = buildSeedDb();
    await jsonStorage.set(DB_KEY, seeded);
    return seeded;
  })();
  return dbPromise;
}

/** Debounced write of the whole database to AsyncStorage. */
export function persistDb(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    void flushDb();
  }, 60);
}

export async function flushDb(): Promise<void> {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = undefined;
  if (!dbPromise) return;
  await jsonStorage.set(DB_KEY, await dbPromise);
}

export async function resetDb(): Promise<void> {
  const seeded = buildSeedDb();
  dbPromise = Promise.resolve(seeded);
  await jsonStorage.set(DB_KEY, seeded);
}

/** Test helper: forget the in-memory instance so the next call reloads from storage (simulates an app restart). */
export function unloadDbForTests(): void {
  dbPromise = undefined;
}

export const defaultCurrencyFor = currencyForCountry;
