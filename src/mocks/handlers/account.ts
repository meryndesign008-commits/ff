import { mockNetworkConfig } from '@/config/commerce';
import { COUNTRIES, PAYMENT_META } from '@/config/countries';
import { ApiError } from '@/services/api/errors';
import type { AccountApi, AuthApi, DevApi, OtpChallenge, SupportApi } from '@/services/api/types';
import type { Address, AddressInput, AuthSession, ChatMessage, SavedPaymentMethod } from '@/types';
import { uid } from '@/utils/format';
import { normaliseGhPhone, normaliseUkPhone, normaliseUkPostcode } from '@/utils/validation';

import { currentUser, GUEST_ID, publicUser, pushNotification, requireUser, resetDb, tokenFor, type Db, type DbUser } from '../db';
import { request } from '../network';
import { COUPONS, FAQS } from '../seed/catalog';
import { scheduleReply } from './catalog';
import { devAdvanceOrder } from './commerce';

const session = (user: DbUser): AuthSession => ({ token: tokenFor(user.id), user: publicUser(user) });

const maskPhone = (phone: string) => `${phone.slice(0, 4)} ••• ••• ${phone.slice(-3)}`;
const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, '$1••••$2');

function welcome(db: Db, user: DbUser) {
  pushNotification(db, {
    userId: user.id,
    type: 'promo',
    title: 'Akwaaba! Welcome to SankoBridge',
    body: 'Use code AKWAABA10 for 10% off your first basket from Ghana or the UK.',
    link: '/account/coupons',
  });
}

export const authApi: AuthApi = {
  me: () =>
    request((db) => {
      const user = currentUser(db);
      return user ? publicUser(user) : null;
    }),

  login: (email, password) =>
    request((db) => {
      const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user || user.password !== password) throw new ApiError('INVALID_CREDENTIALS', 'That email and password don’t match. Try the demo credentials below.');
      return session(user);
    }),

  signup: (input) =>
    request(
      (db): OtpChallenge => {
        const email = input.email.trim().toLowerCase();
        if (db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError('EMAIL_TAKEN', 'An account with this email already exists. Try signing in.');
        const phone = input.country === 'GH' ? normaliseGhPhone(input.phone) : normaliseUkPhone(input.phone);
        const user: DbUser = { id: uid('u'), name: input.name.trim(), email, phone, country: input.country, createdAt: new Date().toISOString(), password: input.password, provider: 'password' };
        const challengeId = uid('otp');
        db.pendingSignups = [...db.pendingSignups.filter((p) => p.user.email !== email), { id: challengeId, user, code: mockNetworkConfig.demoOtp }];
        return { challengeId, destination: maskPhone(phone) };
      },
      { write: true },
    ),

  verifyOtp: (challengeId, code) =>
    request(
      (db) => {
        const pending = db.pendingSignups.find((p) => p.id === challengeId);
        if (!pending) throw new ApiError('INVALID_OTP', 'This code has expired. Request a new one.');
        if (pending.code !== code) throw new ApiError('INVALID_OTP', 'That code is not correct. Check the SMS and try again.');
        db.pendingSignups = db.pendingSignups.filter((p) => p.id !== challengeId);
        db.users.push(pending.user);
        welcome(db, pending.user);
        return session(pending.user);
      },
      { write: true },
    ),

  resendOtp: (challengeId) =>
    request((db) => {
      if (!db.pendingSignups.some((p) => p.id === challengeId)) throw new ApiError('INVALID_OTP', 'This sign-up has expired. Please start again.');
    }),

  socialLogin: (provider, country) =>
    request(
      (db) => {
        const email = `${provider}.shopper@sankobridge.app`;
        let user = db.users.find((u) => u.email === email);
        if (!user) {
          user = {
            id: uid('u'),
            name: provider === 'google' ? 'Nana Google' : 'Alex Apple',
            email,
            phone: country === 'GH' ? '+233205550101' : '+447700900456',
            country,
            createdAt: new Date().toISOString(),
            password: uid('pw'),
            provider,
          };
          db.users.push(user);
          welcome(db, user);
        }
        return session(user);
      },
      { write: true },
    ),

  requestPasswordReset: (email) =>
    request(
      (db): OtpChallenge => {
        const key = email.trim().toLowerCase();
        // Always answer the same way so the endpoint cannot be used to discover accounts.
        if (db.users.some((u) => u.email.toLowerCase() === key)) db.resetCodes[key] = mockNetworkConfig.demoOtp;
        return { challengeId: key, destination: maskEmail(key) };
      },
      { write: true },
    ),

  resetPassword: (email, code, newPassword) =>
    request(
      (db) => {
        const key = email.trim().toLowerCase();
        const user = db.users.find((u) => u.email.toLowerCase() === key);
        if (!user || db.resetCodes[key] !== code) throw new ApiError('INVALID_OTP', 'That code is not correct or has expired.');
        user.password = newPassword;
        delete db.resetCodes[key];
      },
      { write: true },
    ),

  updateProfile: (patch) =>
    request(
      (db) => {
        const user = requireUser(db);
        const email = patch.email.trim().toLowerCase();
        if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email)) throw new ApiError('EMAIL_TAKEN', 'Another account already uses this email.');
        user.name = patch.name.trim();
        user.email = email;
        user.phone = patch.phone.trim();
        return publicUser(user);
      },
      { write: true },
    ),

  logout: () => request(() => undefined),

  deleteAccount: () =>
    request(
      (db) => {
        const user = requireUser(db);
        db.users = db.users.filter((u) => u.id !== user.id);
        delete db.carts[user.id];
        delete db.wishlists[user.id];
        delete db.addresses[user.id];
        delete db.paymentMethods[user.id];
        delete db.follows[user.id];
        delete db.supportThreads[user.id];
        db.orders = db.orders.filter((o) => o.userId !== user.id);
        db.notifications = db.notifications.filter((n) => n.userId !== user.id);
        db.reviews = db.reviews.filter((r) => r.userId !== user.id);
      },
      { write: true },
    ),
};

function normaliseAddress(input: AddressInput): AddressInput {
  if (input.country === 'GH') {
    return { ...input, phone: normaliseGhPhone(input.phone), ghanaPostGps: input.ghanaPostGps.toUpperCase().replace(/\s/g, '') };
  }
  return { ...input, phone: normaliseUkPhone(input.phone), postcode: normaliseUkPostcode(input.postcode) };
}

function ensureDefault<T extends { isDefault: boolean; country: string }>(list: T[], perCountry: boolean): void {
  const groups = perCountry ? [...new Set(list.map((i) => i.country))].map((c) => list.filter((i) => i.country === c)) : [list];
  groups.forEach((group) => {
    if (group.length && !group.some((i) => i.isDefault)) group[0].isDefault = true;
  });
}

export const accountApi: AccountApi = {
  addresses: () => request((db) => db.addresses[requireUser(db).id] ?? []),

  saveAddress: (input, id) =>
    request(
      (db) => {
        const user = requireUser(db);
        const list = (db.addresses[user.id] ??= []);
        const clean = normaliseAddress(input);
        if (clean.isDefault) list.forEach((a) => (a.isDefault = false));
        const address = { ...clean, id: id ?? uid('adr') } as Address;
        const index = list.findIndex((a) => a.id === id);
        if (index >= 0) list[index] = address;
        else list.push(address);
        ensureDefault(list, false);
        return list;
      },
      { write: true },
    ),

  removeAddress: (id) =>
    request(
      (db) => {
        const user = requireUser(db);
        const list = (db.addresses[user.id] ?? []).filter((a) => a.id !== id);
        ensureDefault(list, false);
        db.addresses[user.id] = list;
        return list;
      },
      { write: true },
    ),

  paymentMethods: () => request((db) => db.paymentMethods[requireUser(db).id] ?? []),

  addPaymentMethod: ({ type, label, detail, country }) =>
    request(
      (db) => {
        const user = requireUser(db);
        if (!COUNTRIES[country].paymentMethods.includes(type)) throw new ApiError('VALIDATION', `${PAYMENT_META[type].label} is not available in ${COUNTRIES[country].name}.`);
        const list = (db.paymentMethods[user.id] ??= []);
        const method: SavedPaymentMethod = { id: uid('pm'), type, label, detail, country, isDefault: false };
        list.push(method);
        ensureDefault(list, true);
        return list;
      },
      { write: true },
    ),

  removePaymentMethod: (id) =>
    request(
      (db) => {
        const user = requireUser(db);
        const list = (db.paymentMethods[user.id] ?? []).filter((m) => m.id !== id);
        ensureDefault(list, true);
        db.paymentMethods[user.id] = list;
        return list;
      },
      { write: true },
    ),

  setDefaultPaymentMethod: (id) =>
    request(
      (db) => {
        const user = requireUser(db);
        const list = db.paymentMethods[user.id] ?? [];
        const target = list.find((m) => m.id === id);
        if (!target) throw new ApiError('NOT_FOUND', 'Payment method not found.');
        list.forEach((m) => {
          if (m.country === target.country) m.isDefault = m.id === id;
        });
        return list;
      },
      { write: true },
    ),

  coupons: () => request(() => COUPONS),
};

const SUPPORT_REPLIES: [keywords: string[], reply: string][] = [
  [['track', 'where', 'late', 'delay'], 'I can help with tracking. Open Orders, tap the order, and you will see a live timeline for each shipment. International parcels can pause for a day or two at customs - that is normal.'],
  [['duty', 'duties', 'customs', 'tax'], 'Estimated duties and taxes are collected at checkout for international shipments, so nothing is due on delivery. Local orders never have duties.'],
  [['refund', 'return'], 'You can start a return from the order page within 30 days of delivery. Refunds reach Mobile Money in about 24 hours and cards in 3-5 working days.'],
  [['momo', 'mobile money', 'payment', 'pay', 'card'], 'If a payment fails you are not charged. Tap “Try again” on the result screen - it reuses the same order reference so you can never pay twice.'],
  [['sea', 'air', 'shipping', 'ship', 'deliver'], 'Air freight takes about 5-9 days and sea freight 5-7 weeks. Sea is much cheaper for heavy items like appliances. You can pick per shipment at checkout.'],
];

function supportThread(db: Db, userId: string): ChatMessage[] {
  return (db.supportThreads[userId] ??= [
    { id: uid('msg'), from: 'them', text: 'Hi, I’m Esi from SankoBridge support. Ask me about shipping, customs, payments or returns.', at: new Date().toISOString() },
  ]);
}

export const supportApi: SupportApi = {
  faqs: () => request(() => FAQS),
  thread: () => request((db) => supportThread(db, currentUser(db)?.id ?? GUEST_ID), { write: true }),
  send: (text) =>
    request(
      (db) => {
        const owner = currentUser(db)?.id ?? GUEST_ID;
        const thread = supportThread(db, owner);
        thread.push({ id: uid('msg'), from: 'me', text: text.trim(), at: new Date().toISOString() });
        const lower = text.toLowerCase();
        const match = SUPPORT_REPLIES.find(([keywords]) => keywords.some((k) => lower.includes(k)));
        scheduleReply((d) => supportThread(d, owner), match?.[1] ?? 'Thanks for getting in touch. Could you share your order number so I can take a closer look?');
        return thread;
      },
      { write: true },
    ),
};

export const devApi: DevApi = {
  reset: async () => {
    await resetDb();
  },
  advanceOrder: (orderId) => request((db) => devAdvanceOrder(db, orderId), { write: true, bypassDevFlags: true }),
};
