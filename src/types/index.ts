import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export type CountryCode = 'GH' | 'UK';
export type CurrencyCode = 'GHS' | 'GBP';

/** Money is always stored as integer minor units (pesewas / pence). */
export interface Money {
  amount: number;
  currency: CurrencyCode;
}

/** 1 GBP = rateScaled / scale GHS. Integer maths only. */
export interface FxSnapshot {
  rateScaled: number;
  scale: number;
  asOf: string;
}

export type ShippingMethod = 'local_delivery' | 'pickup' | 'air' | 'sea';
export type RouteType = 'local' | 'international';

export interface Category {
  id: string;
  name: string;
  icon: IconName;
  image: string;
  blurb: string;
}

export interface Seller {
  id: string;
  name: string;
  country: CountryCode;
  city: string;
  about: string;
  logo: string;
  banner: string;
  rating: number;
  reviewCount: number;
  followers: number;
  joinedYear: number;
  responseTime: string;
  verified: boolean;
}

export interface ProductVariant {
  id: string;
  label: string;
  /** Added to the base price, in the product's own currency (minor units). */
  priceDelta: number;
  stock: number;
  imageIndex?: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  title: string;
  brand: string;
  categoryId: string;
  sellerId: string;
  origin: CountryCode;
  description: string;
  images: string[];
  /** Base price in the origin currency, minor units. */
  price: number;
  /** Pre-discount price in the origin currency, minor units. */
  compareAtPrice?: number;
  currency: CurrencyCode;
  weightGrams: number;
  stock: number;
  variantName?: string;
  variants?: ProductVariant[];
  specs: ProductSpec[];
  rating: number;
  reviewCount: number;
  soldCount: number;
  createdAt: string;
  /** Countries this item may be delivered to (export restrictions). */
  shipsTo: CountryCode[];
  restrictionNote?: string;
  tags: string[];
  flashDeal: boolean;
  returnsDays: number;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  author: string;
  authorCity: string;
  rating: number;
  title: string;
  body: string;
  photos: string[];
  createdAt: string;
  verified: boolean;
}

export interface ReviewSummary {
  average: number;
  count: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface Question {
  id: string;
  productId: string;
  question: string;
  askedBy: string;
  answer?: string;
  answeredBy?: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: CountryCode;
  avatar?: string;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

interface AddressBase {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  isDefault: boolean;
}

export interface GhAddress extends AddressBase {
  country: 'GH';
  region: string;
  city: string;
  area: string;
  landmark: string;
  ghanaPostGps: string;
}

export interface UkAddress extends AddressBase {
  country: 'UK';
  line1: string;
  line2?: string;
  town: string;
  county?: string;
  postcode: string;
}

export type Address = GhAddress | UkAddress;
export type AddressInput = Omit<GhAddress, 'id'> | Omit<UkAddress, 'id'>;

export type PaymentMethodType =
  | 'mtn_momo'
  | 'telecel_cash'
  | 'at_money'
  | 'card'
  | 'apple_pay'
  | 'google_pay'
  | 'paypal';

/** Saved methods never contain a PAN or CVV - only a display label and last four digits. */
export interface SavedPaymentMethod {
  id: string;
  type: PaymentMethodType;
  label: string;
  detail: string;
  country: CountryCode;
  isDefault: boolean;
}

export interface PaymentSelection {
  type: PaymentMethodType;
  label: string;
  detail: string;
  savedMethodId?: string;
}

export interface CartItem {
  /** `${productId}` or `${productId}:${variantId}` */
  key: string;
  productId: string;
  variantId?: string;
  quantity: number;
  selected: boolean;
  savedForLater: boolean;
  /** Unit price (origin currency, minor units) when the item was added. */
  priceAtAdd: number;
  addedAt: string;
}

export interface CartLine extends CartItem {
  product: Product;
}

export type CouponType = 'percent' | 'fixed' | 'free_local_delivery';

export interface Coupon {
  code: string;
  title: string;
  description: string;
  type: CouponType;
  /** percent: whole percent. fixed: minor units in `currency`. */
  value: number;
  currency?: CurrencyCode;
  minSpend?: Money;
  maxDiscount?: Money;
  expiresAt: string;
}

export interface CartView {
  items: CartLine[];
  coupon?: Coupon;
}

export interface WishlistEntry {
  productId: string;
  priceAtAdd: number;
  addedAt: string;
}

export interface WishlistLine extends WishlistEntry {
  product: Product;
}

export type LocalDeliveryStatus = 'placed' | 'confirmed' | 'packed' | 'out_for_delivery' | 'delivered';
export type PickupStatus = 'placed' | 'confirmed' | 'packed' | 'ready_for_pickup' | 'collected';
export type InternationalStatus =
  | 'placed'
  | 'confirmed'
  | 'at_origin_hub'
  | 'in_transit'
  | 'customs'
  | 'at_destination_hub'
  | 'out_for_delivery'
  | 'delivered';
export type ShipmentStatus = LocalDeliveryStatus | PickupStatus | InternationalStatus | 'cancelled';

export interface ShipmentEvent {
  status: ShipmentStatus;
  at: string;
}

export interface OrderItem {
  key: string;
  productId: string;
  variantId?: string;
  variantLabel?: string;
  title: string;
  image: string;
  origin: CountryCode;
  sellerId: string;
  quantity: number;
  /** Unit price in the order currency (minor units), FX already applied. */
  unitPrice: number;
  /** Unit price in the product's origin currency. */
  originalUnitPrice: Money;
  weightGrams: number;
  reviewed: boolean;
}

export interface OrderShipment {
  id: string;
  origin: CountryCode;
  destination: CountryCode;
  routeType: RouteType;
  method: ShippingMethod;
  itemKeys: string[];
  fee: number;
  duties: number;
  weightGrams: number;
  etaFrom: string;
  etaTo: string;
  trackingNumber: string;
  status: ShipmentStatus;
  history: ShipmentEvent[];
  autoAdvance: boolean;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  shipping: number;
  duties: number;
  total: number;
}

export type ReturnStatus = 'requested' | 'approved' | 'refunded';

export interface ReturnRequest {
  id: string;
  reason: string;
  details: string;
  photos: string[];
  itemKeys: string[];
  status: ReturnStatus;
  createdAt: string;
  refundAmount: number;
}

export type OrderGroup = 'active' | 'completed' | 'cancelled' | 'returns';

export interface Order {
  id: string;
  number: string;
  userId: string;
  createdAt: string;
  currency: CurrencyCode;
  /** FX rate locked at the moment the order was placed. */
  fx: FxSnapshot;
  items: OrderItem[];
  shipments: OrderShipment[];
  totals: OrderTotals;
  couponCode?: string;
  address: Address;
  payment: PaymentSelection & { status: 'paid' | 'refunded' };
  cancelledAt?: string;
  cancelReason?: string;
  returnRequest?: ReturnRequest;
}

export interface PlaceOrderInput {
  /** Client generated; the same key always resolves to the same order. */
  idempotencyKey: string;
  addressId: string;
  currency: CurrencyCode;
  methods: Partial<Record<CountryCode, ShippingMethod>>;
  payment: PaymentSelection;
  /** Total shown to the shopper; rejected if it no longer matches the server total. */
  expectedTotal: number;
}

export type NotificationType = 'order' | 'promo' | 'price_drop';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  /** In-app deep link, e.g. /order/ord_1 */
  link: string;
}

export interface ChatMessage {
  id: string;
  from: 'me' | 'them';
  text: string;
  at: string;
}

export interface Faq {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export interface Promo {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  image: string;
  link: string;
}

export type ProductSort = 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'popularity';
export type OriginFilter = 'ALL' | CountryCode;

export interface ProductQuery {
  q?: string;
  origin?: OriginFilter;
  categoryId?: string;
  sellerId?: string;
  /** Price bounds in `currency` minor units. */
  minPrice?: number;
  maxPrice?: number;
  brands?: string[];
  minRating?: number;
  discountedOnly?: boolean;
  inStockOnly?: boolean;
  localOnly?: boolean;
  shipsToMe?: boolean;
  flashDealsOnly?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
  /** Context used for price / local / eligibility filters. */
  currency: CurrencyCode;
  deliveryCountry: CountryCode;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface HomeFeed {
  promos: Promo[];
  flashDeals: Product[];
  flashDealsEndAt: string;
  trending: Product[];
  newArrivals: Product[];
  recommended: Product[];
  nearYou: Product[];
  shippedFromAbroad: Product[];
}

export interface ProductDetail {
  product: Product;
  seller: Seller;
  reviews: Review[];
  reviewSummary: ReviewSummary;
  questions: Question[];
  related: Product[];
}

export interface SellerProfile {
  seller: Seller;
  following: boolean;
  productCount: number;
}

export interface NotificationPrefs {
  orders: boolean;
  promos: boolean;
  priceDrops: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';
