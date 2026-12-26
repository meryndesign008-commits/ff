import type { Api } from '@/services/api/types';

import { accountApi, authApi, devApi, supportApi } from './handlers/account';
import { catalogApi, reviewApi, sellerApi } from './handlers/catalog';
import { cartApi, notificationApi, orderApi, wishlistApi } from './handlers/commerce';

/**
 * In-memory + AsyncStorage implementation of the `Api` contract.
 * Only `src/services/api/index.ts` imports this module - screens never do.
 */
export function createMockApi(): Api {
  return {
    auth: authApi,
    catalog: catalogApi,
    sellers: sellerApi,
    reviews: reviewApi,
    cart: cartApi,
    wishlist: wishlistApi,
    account: accountApi,
    orders: orderApi,
    notifications: notificationApi,
    support: supportApi,
    dev: devApi,
  };
}
