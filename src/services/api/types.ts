import type {
  Address, AddressInput, AppNotification, AuthSession, CartItem, CartView, Category, ChatMessage, CountryCode, Coupon, CurrencyCode, Faq,
  HomeFeed, Order, OriginFilter, Page, PaymentMethodType, PlaceOrderInput, Product, ProductDetail, ProductQuery, Question, Review,
  SavedPaymentMethod, SellerProfile, User, WishlistLine,
} from '@/types';

/**
 * The contract between the app and its backend.
 * Screens only ever reach these methods through query hooks, so swapping the mock
 * for a real HTTP implementation requires no screen changes (see README > Migration).
 */

export interface SignupInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  country: CountryCode;
}

export interface OtpChallenge {
  challengeId: string;
  /** Masked destination, e.g. "+233 ••• ••• 456" */
  destination: string;
}

export interface AuthApi {
  /** Resolves the user for the stored token, or null when signed out / token invalid. */
  me(): Promise<User | null>;
  login(email: string, password: string): Promise<AuthSession>;
  signup(input: SignupInput): Promise<OtpChallenge>;
  verifyOtp(challengeId: string, code: string): Promise<AuthSession>;
  resendOtp(challengeId: string): Promise<void>;
  socialLogin(provider: 'google' | 'apple', country: CountryCode): Promise<AuthSession>;
  requestPasswordReset(email: string): Promise<OtpChallenge>;
  resetPassword(email: string, code: string, newPassword: string): Promise<void>;
  updateProfile(patch: Pick<User, 'name' | 'email' | 'phone'>): Promise<User>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;
}

export interface CatalogApi {
  home(params: { origin: OriginFilter; deliveryCountry: CountryCode }): Promise<HomeFeed>;
  categories(): Promise<(Category & { productCount: number })[]>;
  products(query: ProductQuery): Promise<Page<Product>>;
  product(id: string): Promise<ProductDetail>;
  productsByIds(ids: string[]): Promise<Product[]>;
  suggestions(term: string): Promise<string[]>;
  popularSearches(): Promise<string[]>;
  brands(): Promise<string[]>;
  askQuestion(productId: string, question: string): Promise<Question>;
}

export interface SellerApi {
  profile(sellerId: string): Promise<SellerProfile>;
  setFollowing(sellerId: string, following: boolean): Promise<SellerProfile>;
  thread(sellerId: string): Promise<ChatMessage[]>;
  sendMessage(sellerId: string, text: string): Promise<ChatMessage[]>;
}

export interface MyReview extends Review {
  productTitle: string;
  productImage: string;
}

export interface CreateReviewInput {
  productId: string;
  orderId?: string;
  rating: number;
  title: string;
  body: string;
  photos: string[];
}

export interface ReviewApi {
  mine(): Promise<MyReview[]>;
  create(input: CreateReviewInput): Promise<Review>;
}

export interface AddToCartInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface CartApi {
  get(): Promise<CartView>;
  add(input: AddToCartInput): Promise<CartView>;
  update(key: string, patch: Partial<Pick<CartItem, 'quantity' | 'selected' | 'savedForLater'>>): Promise<CartView>;
  remove(key: string): Promise<CartView>;
  /** Puts a previously removed line back (undo). */
  restore(item: CartItem): Promise<CartView>;
  selectAll(selected: boolean): Promise<CartView>;
  applyCoupon(code: string, context: { currency: CurrencyCode; deliveryCountry: CountryCode }): Promise<CartView>;
  removeCoupon(): Promise<CartView>;
  /** Merges the guest cart and wishlist into the signed-in user's. Called once after login. */
  mergeGuest(): Promise<CartView>;
}

export interface WishlistApi {
  get(): Promise<WishlistLine[]>;
  set(productId: string, wished: boolean): Promise<WishlistLine[]>;
}

export interface AccountApi {
  addresses(): Promise<Address[]>;
  saveAddress(input: AddressInput, id?: string): Promise<Address[]>;
  removeAddress(id: string): Promise<Address[]>;
  paymentMethods(): Promise<SavedPaymentMethod[]>;
  addPaymentMethod(input: { type: PaymentMethodType; label: string; detail: string; country: CountryCode }): Promise<SavedPaymentMethod[]>;
  removePaymentMethod(id: string): Promise<SavedPaymentMethod[]>;
  setDefaultPaymentMethod(id: string): Promise<SavedPaymentMethod[]>;
  coupons(): Promise<Coupon[]>;
}

export interface ReturnInput {
  reason: string;
  details: string;
  photos: string[];
}

export interface OrderApi {
  list(): Promise<Order[]>;
  get(id: string): Promise<Order>;
  /** Validates stock, coupon and totals server-side, takes payment, then creates the order. Idempotent per key. */
  place(input: PlaceOrderInput): Promise<Order>;
  cancel(id: string, reason: string): Promise<Order>;
  requestReturn(id: string, input: ReturnInput): Promise<Order>;
  /** Adds every still-available item of the order back into the cart. */
  reorder(id: string): Promise<{ cart: CartView; added: number; skipped: number }>;
}

export interface NotificationApi {
  list(): Promise<AppNotification[]>;
  markRead(id: string): Promise<AppNotification[]>;
  markAllRead(): Promise<AppNotification[]>;
}

export interface SupportApi {
  faqs(): Promise<Faq[]>;
  thread(): Promise<ChatMessage[]>;
  send(text: string): Promise<ChatMessage[]>;
}

/** Developer-only helpers. A real backend would expose these on a staging environment only. */
export interface DevApi {
  reset(): Promise<void>;
  advanceOrder(orderId: string): Promise<Order>;
}

export interface Api {
  auth: AuthApi;
  catalog: CatalogApi;
  sellers: SellerApi;
  reviews: ReviewApi;
  cart: CartApi;
  wishlist: WishlistApi;
  account: AccountApi;
  orders: OrderApi;
  notifications: NotificationApi;
  support: SupportApi;
  dev: DevApi;
}
