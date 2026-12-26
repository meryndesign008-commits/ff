import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CountryCode, CurrencyCode, NotificationPrefs, ThemeMode } from '@/types';
import { currencyForCountry } from '@/utils/money';
import { zustandStorage } from '@/utils/storage';

const MAX_RECENT_SEARCHES = 8;
const MAX_RECENTLY_VIEWED = 12;

interface SettingsState {
  hydrated: boolean;
  hasOnboarded: boolean;
  /** "Where are you shopping from?" - drives default currency and default delivery country. */
  shoppingCountry: CountryCode;
  /** Country of the delivery address. THE input to every shipping decision. */
  deliveryCountry: CountryCode;
  deliveryAddressId?: string;
  /** Manual override from Settings; undefined means "follow shopping country". */
  currencyOverride?: CurrencyCode;
  themeMode: ThemeMode;
  notificationPrefs: NotificationPrefs;
  recentSearches: string[];
  recentlyViewed: string[];
  listLayout: 'grid' | 'list';
  completeOnboarding: (country: CountryCode) => void;
  setShoppingCountry: (country: CountryCode) => void;
  setDelivery: (country: CountryCode, addressId?: string) => void;
  setCurrencyOverride: (currency?: CurrencyCode) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => void;
  addRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
  addRecentlyViewed: (productId: string) => void;
  setListLayout: (layout: 'grid' | 'list') => void;
  reset: () => void;
}

const defaults = {
  hasOnboarded: false,
  shoppingCountry: 'GH' as CountryCode,
  deliveryCountry: 'GH' as CountryCode,
  deliveryAddressId: undefined,
  currencyOverride: undefined,
  themeMode: 'system' as ThemeMode,
  notificationPrefs: { orders: true, promos: true, priceDrops: true },
  recentSearches: [] as string[],
  recentlyViewed: [] as string[],
  listLayout: 'grid' as const,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      hydrated: false,
      ...defaults,
      completeOnboarding: (country) =>
        set({ hasOnboarded: true, shoppingCountry: country, deliveryCountry: country, deliveryAddressId: undefined }),
      setShoppingCountry: (country) => set({ shoppingCountry: country }),
      setDelivery: (country, addressId) => set({ deliveryCountry: country, deliveryAddressId: addressId }),
      setCurrencyOverride: (currency) => set({ currencyOverride: currency }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setNotificationPref: (key, value) =>
        set((s) => ({ notificationPrefs: { ...s.notificationPrefs, [key]: value } })),
      addRecentSearch: (term) =>
        set((s) => {
          const t = term.trim();
          if (!t) return s;
          const next = [t, ...s.recentSearches.filter((x) => x.toLowerCase() !== t.toLowerCase())];
          return { recentSearches: next.slice(0, MAX_RECENT_SEARCHES) };
        }),
      clearRecentSearches: () => set({ recentSearches: [] }),
      addRecentlyViewed: (productId) =>
        set((s) => ({
          recentlyViewed: [productId, ...s.recentlyViewed.filter((id) => id !== productId)].slice(0, MAX_RECENTLY_VIEWED),
        })),
      setListLayout: (listLayout) => set({ listLayout }),
      reset: () => set({ ...defaults }),
    }),
    {
      name: 'sb.settings.v1',
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ hydrated: _h, ...rest }) => rest,
      onRehydrateStorage: () => () => {
        useSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Active display currency: manual override, else the shopping country's currency. */
export function useCurrency(): CurrencyCode {
  return useSettingsStore((s) => s.currencyOverride ?? currencyForCountry(s.shoppingCountry));
}

export function getCurrency(): CurrencyCode {
  const s = useSettingsStore.getState();
  return s.currencyOverride ?? currencyForCountry(s.shoppingCountry);
}

export const useDeliveryCountry = (): CountryCode => useSettingsStore((s) => s.deliveryCountry);
