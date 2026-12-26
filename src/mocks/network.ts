import { mockNetworkConfig } from '@/config/commerce';
import { ApiError } from '@/services/api/errors';
import { useDevStore } from '@/store/devStore';

import { getDb, persistDb, type Db } from './db';

const sleep = (ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

function latency(): number {
  const [min, max] = mockNetworkConfig.latencyMs;
  return Math.round(min + Math.random() * (max - min));
}

interface RequestOptions {
  /** Persist the database after the handler runs. */
  write?: boolean;
  extraDelayMs?: number;
  /** Dev-menu calls must work even while errors / offline are being simulated. */
  bypassDevFlags?: boolean;
}

/**
 * Every mock endpoint goes through here: 300-1200ms latency, simulated offline / server
 * errors, persistence, and a deep clone so callers can never mutate the "server" state.
 */
export async function request<T>(handler: (db: Db) => T | Promise<T>, options: RequestOptions = {}): Promise<T> {
  await sleep(latency() + (options.extraDelayMs ?? 0));
  if (!options.bypassDevFlags) {
    const dev = useDevStore.getState();
    if (dev.offline) throw new ApiError('OFFLINE', 'No internet connection.');
    if (dev.forceErrors) throw new ApiError('SERVER', 'The server returned an error (forced from the dev menu).');
  }
  const db = await getDb();
  const result = await handler(db);
  if (options.write) persistDb();
  return result === undefined ? result : (JSON.parse(JSON.stringify(result)) as T);
}
