import { tokenStorage } from '@/utils/storage';

const TOKEN_KEY = 'sb.auth.token';

let memoryToken: string | null = null;

/**
 * Holds the bearer token for the current session.
 * A real HTTP client reads `getSessionToken()` to build the Authorization header;
 * the mock backend reads it to work out who is calling.
 */
export function getSessionToken(): string | null {
  return memoryToken;
}

export async function loadSessionToken(): Promise<string | null> {
  memoryToken = await tokenStorage.get(TOKEN_KEY);
  return memoryToken;
}

export async function setSessionToken(token: string): Promise<void> {
  memoryToken = token;
  await tokenStorage.set(TOKEN_KEY, token);
}

export async function clearSessionToken(): Promise<void> {
  memoryToken = null;
  await tokenStorage.remove(TOKEN_KEY);
}
