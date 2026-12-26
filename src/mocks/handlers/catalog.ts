import { commerceConfig, mockNetworkConfig } from '@/config/commerce';
import { ApiError } from '@/services/api/errors';
import type { CatalogApi, CreateReviewInput, MyReview, ReviewApi, SellerApi } from '@/services/api/types';
import type { ChatMessage, Product, ProductQuery, Question, Review, ReviewSummary } from '@/types';
import { uid } from '@/utils/format';
import { convertMinor } from '@/utils/money';

import { allProducts, currentUser, getDb, mustFindProduct, persistDb, requireUser, sellerWithRating, type Db } from '../db';
import { request } from '../network';
import { CATEGORIES, POPULAR_SEARCHES, PROMOS, SELLERS } from '../seed/catalog';
import { SEED_QUESTIONS, SEED_REVIEWS } from '../seed/reviews';

const HOUR = 3_600_000;

function haystack(p: Product): string {
  const category = CATEGORIES.find((c) => c.id === p.categoryId)?.name ?? '';
  const seller = SELLERS.find((s) => s.id === p.sellerId)?.name ?? '';
  return `${p.title} ${p.brand} ${p.tags.join(' ')} ${category} ${seller}`.toLowerCase();
}

function relevance(p: Product, tokens: string[]): number {
  const title = p.title.toLowerCase();
  let score = 0;
  tokens.forEach((t) => {
    if (title.startsWith(t)) score += 6;
    if (title.includes(t)) score += 4;
    if (p.tags.some((tag) => tag.includes(t))) score += 3;
    if (p.brand.toLowerCase().includes(t)) score += 2;
  });
  return score + p.rating / 10 + Math.min(p.soldCount, 5000) / 50_000;
}

export function filterProducts(products: Product[], q: ProductQuery): Product[] {
  const tokens = (q.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const priceOf = (p: Product) => convertMinor(p.price, p.currency, q.currency);
  const filtered = products.filter((p) => {
    if (tokens.length && !tokens.every((t) => haystack(p).includes(t))) return false;
    if (q.origin && q.origin !== 'ALL' && p.origin !== q.origin) return false;
    if (q.categoryId && p.categoryId !== q.categoryId) return false;
    if (q.sellerId && p.sellerId !== q.sellerId) return false;
    if (q.minPrice !== undefined && priceOf(p) < q.minPrice) return false;
    if (q.maxPrice !== undefined && priceOf(p) > q.maxPrice) return false;
    if (q.brands?.length && !q.brands.includes(p.brand)) return false;
    if (q.minRating !== undefined && p.rating < q.minRating) return false;
    if (q.discountedOnly && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
    if (q.inStockOnly && p.stock <= 0) return false;
    if (q.localOnly && p.origin !== q.deliveryCountry) return false;
    if (q.shipsToMe && !p.shipsTo.includes(q.deliveryCountry)) return false;
    if (q.flashDealsOnly && !p.flashDeal) return false;
    return true;
  });
  const sort = q.sort ?? 'relevance';
  const by: Record<typeof sort, (a: Product, b: Product) => number> = {
    relevance: (a, b) => (tokens.length ? relevance(b, tokens) - relevance(a, tokens) : b.soldCount * b.rating - a.soldCount * a.rating),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    price_asc: (a, b) => priceOf(a) - priceOf(b),
    price_desc: (a, b) => priceOf(b) - priceOf(a),
    rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
    popularity: (a, b) => b.soldCount - a.soldCount,
  };
  return filtered.sort(by[sort]);
}

function summarise(reviews: Review[]): ReviewSummary {
  const breakdown: ReviewSummary['breakdown'] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.forEach((r) => {
    breakdown[Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5] += 1;
  });
  const sum = reviews.reduce((s, r) => s + r.rating, 0);
  return { average: reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : 0, count: reviews.length, breakdown };
}

export const catalogApi: CatalogApi = {
  home: ({ origin, deliveryCountry }) =>
    request((db) => {
      const pool = allProducts(db).filter((p) => origin === 'ALL' || p.origin === origin);
      const inStock = pool.filter((p) => p.stock > 0);
      const windowMs = commerceConfig.flashDeals.durationHours * HOUR;
      const top = (list: Product[], cmp: (a: Product, b: Product) => number, n = 10) => [...list].sort(cmp).slice(0, n);
      return {
        promos: PROMOS,
        flashDeals: top(pool.filter((p) => p.flashDeal), (a, b) => b.soldCount - a.soldCount, 12),
        flashDealsEndAt: new Date(Math.ceil((Date.now() + 1) / windowMs) * windowMs).toISOString(),
        trending: top(inStock, (a, b) => b.soldCount - a.soldCount),
        newArrivals: top(pool, (a, b) => b.createdAt.localeCompare(a.createdAt)),
        recommended: top(inStock.filter((p) => p.reviewCount >= 4), (a, b) => b.rating * 100 + (b.soldCount % 97) - (a.rating * 100 + (a.soldCount % 97)), 12),
        nearYou: top(inStock.filter((p) => p.origin === deliveryCountry), (a, b) => b.rating - a.rating || b.soldCount - a.soldCount),
        shippedFromAbroad: top(inStock.filter((p) => p.origin !== deliveryCountry && p.shipsTo.includes(deliveryCountry)), (a, b) => b.soldCount - a.soldCount),
      };
    }),

  categories: () =>
    request((db) => {
      const products = allProducts(db);
      return CATEGORIES.map((c) => ({ ...c, productCount: products.filter((p) => p.categoryId === c.id).length }));
    }),

  products: (query) =>
    request((db) => {
      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? mockNetworkConfig.pageSize;
      const all = filterProducts(allProducts(db), query);
      const start = (page - 1) * pageSize;
      const items = all.slice(start, start + pageSize);
      return { items, page, pageSize, total: all.length, hasMore: start + items.length < all.length };
    }),

  product: (id) =>
    request((db) => {
      const product = mustFindProduct(db, id);
      const reviews = [...db.reviews.filter((r) => r.productId === id), ...SEED_REVIEWS.filter((r) => r.productId === id)];
      const questions = [...db.questions.filter((q) => q.productId === id), ...SEED_QUESTIONS.filter((q) => q.productId === id)];
      const related = allProducts(db)
        .filter((p) => p.id !== id && (p.categoryId === product.categoryId || p.sellerId === product.sellerId))
        .sort((a, b) => Number(b.categoryId === product.categoryId) - Number(a.categoryId === product.categoryId) || b.soldCount - a.soldCount)
        .slice(0, 10);
      return { product, seller: sellerWithRating(db, product.sellerId), reviews, reviewSummary: summarise(reviews), questions, related };
    }),

  productsByIds: (ids) =>
    request((db) => {
      const products = allProducts(db);
      return ids.flatMap((id) => products.find((p) => p.id === id) ?? []);
    }),

  suggestions: (term) =>
    request((db) => {
      const t = term.trim().toLowerCase();
      if (!t) return [];
      const candidates = new Set<string>();
      const products = allProducts(db);
      CATEGORIES.forEach((c) => c.name.toLowerCase().includes(t) && candidates.add(c.name));
      products.forEach((p) => p.tags.forEach((tag) => tag.includes(t) && candidates.add(tag)));
      products.forEach((p) => p.brand.toLowerCase().includes(t) && candidates.add(p.brand));
      products.forEach((p) => p.title.toLowerCase().includes(t) && candidates.add(p.title.split(' – ')[0]));
      return [...candidates].sort((a, b) => Number(b.toLowerCase().startsWith(t)) - Number(a.toLowerCase().startsWith(t)) || a.length - b.length).slice(0, 7);
    }),

  popularSearches: () => request(() => POPULAR_SEARCHES),

  brands: () => request((db) => [...new Set(allProducts(db).map((p) => p.brand))].sort((a, b) => a.localeCompare(b))),

  askQuestion: (productId, question) =>
    request(
      (db) => {
        const user = requireUser(db);
        mustFindProduct(db, productId);
        const entry: Question = { id: uid('q'), productId, question: question.trim(), askedBy: user.name.split(' ')[0], createdAt: new Date().toISOString() };
        db.questions.unshift(entry);
        return entry;
      },
      { write: true },
    ),
};

const SELLER_REPLIES = [
  'Thanks for your message! Yes, that is in stock and ready to dispatch within 24 hours.',
  'Good question. We ship to both Ghana and the UK - you will see the exact cost at checkout once you pick your address.',
  'We can certainly do that. Add a note after ordering and we will sort it before dispatch.',
  'Medaase! Let us know if you need measurements or more photos.',
];

const threadKey = (userId: string, sellerId: string) => `${userId}:${sellerId}`;

function sellerThread(db: Db, userId: string, sellerId: string): ChatMessage[] {
  const seller = sellerWithRating(db, sellerId);
  return (db.sellerThreads[threadKey(userId, sellerId)] ??= [
    { id: uid('msg'), from: 'them', text: `Hello, welcome to ${seller.name}. How can we help?`, at: new Date().toISOString() },
  ]);
}

/** Appends an automatic reply a moment later, the way a seller (or support agent) would. */
export function scheduleReply(getThread: (db: Db) => ChatMessage[], text: string, delayMs = 1400) {
  setTimeout(() => {
    void getDb().then((db) => {
      getThread(db).push({ id: uid('msg'), from: 'them', text, at: new Date().toISOString() });
      persistDb();
    });
  }, delayMs);
}

export const sellerApi: SellerApi = {
  profile: (sellerId) =>
    request((db) => {
      const user = currentUser(db);
      const following = user ? (db.follows[user.id] ?? []).includes(sellerId) : false;
      const seller = sellerWithRating(db, sellerId);
      return {
        seller: { ...seller, followers: seller.followers + (following ? 1 : 0) },
        following,
        productCount: allProducts(db).filter((p) => p.sellerId === sellerId).length,
      };
    }),

  setFollowing: (sellerId, following) =>
    request(
      (db) => {
        const user = requireUser(db);
        const seller = sellerWithRating(db, sellerId);
        const list = (db.follows[user.id] ?? []).filter((id) => id !== sellerId);
        if (following) list.push(sellerId);
        db.follows[user.id] = list;
        return {
          seller: { ...seller, followers: seller.followers + (following ? 1 : 0) },
          following,
          productCount: allProducts(db).filter((p) => p.sellerId === sellerId).length,
        };
      },
      { write: true },
    ),

  thread: (sellerId) => request((db) => sellerThread(db, requireUser(db).id, sellerId), { write: true }),

  sendMessage: (sellerId, text) =>
    request(
      (db) => {
        const user = requireUser(db);
        const thread = sellerThread(db, user.id, sellerId);
        thread.push({ id: uid('msg'), from: 'me', text: text.trim(), at: new Date().toISOString() });
        const reply = SELLER_REPLIES[thread.filter((m) => m.from === 'me').length % SELLER_REPLIES.length];
        scheduleReply((d) => sellerThread(d, user.id, sellerId), reply);
        return thread;
      },
      { write: true },
    ),
};

export const reviewApi: ReviewApi = {
  mine: () =>
    request((db) => {
      const user = requireUser(db);
      return db.reviews
        .filter((r) => r.userId === user.id)
        .map((r): MyReview => {
          const product = mustFindProduct(db, r.productId);
          return { ...r, productTitle: product.title, productImage: product.images[0] ?? '' };
        });
    }),

  create: (input: CreateReviewInput) =>
    request(
      (db) => {
        const user = requireUser(db);
        mustFindProduct(db, input.productId);
        if (input.rating < 1 || input.rating > 5) throw new ApiError('VALIDATION', 'Choose a rating between 1 and 5.');
        const address = (db.addresses[user.id] ?? []).find((a) => a.isDefault);
        const review: Review = {
          id: uid('rv'),
          productId: input.productId,
          userId: user.id,
          author: user.name,
          authorCity: address ? (address.country === 'GH' ? address.city : address.town) : user.country === 'GH' ? 'Ghana' : 'United Kingdom',
          rating: input.rating,
          title: input.title.trim(),
          body: input.body.trim(),
          photos: input.photos,
          createdAt: new Date().toISOString(),
          verified: Boolean(input.orderId),
        };
        db.reviews.unshift(review);
        db.orders
          .filter((o) => o.userId === user.id && (!input.orderId || o.id === input.orderId))
          .forEach((o) => o.items.forEach((i) => i.productId === input.productId && (i.reviewed = true)));
        return review;
      },
      { write: true },
    ),
};
