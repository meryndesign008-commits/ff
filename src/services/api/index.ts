import { createMockApi } from '@/mocks';

import type { Api } from './types';

/**
 * THE swap point. Replace `createMockApi()` with an HTTP implementation of `Api`
 * (see README > Migrating to a real API) and nothing else in the app changes.
 */
export const api: Api = createMockApi();

export * from './errors';
export * from './session';
export type * from './types';
