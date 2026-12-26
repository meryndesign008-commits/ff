import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

/** JSON key/value persistence used by the mock database and zustand stores. */
export const jsonStorage = {
  async get<T>(key: string): Promise<T | undefined> {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn('[storage] failed to persist', key, error);
    }
  },
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      /* nothing to clean up */
    }
  },
};

export const zustandStorage: StateStorage = {
  getItem: (name) => AsyncStorage.getItem(name),
  setItem: (name, value) => AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};

const secureAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Auth token storage. Uses the platform keychain / keystore through SecureStore.
 * SecureStore has no web implementation, so the web preview falls back to AsyncStorage.
 */
export const tokenStorage = {
  async get(key: string): Promise<string | null> {
    try {
      return secureAvailable ? await SecureStore.getItemAsync(key) : await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      if (secureAvailable) await SecureStore.setItemAsync(key, value);
      else await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.warn('[storage] failed to store token', error);
    }
  },
  async remove(key: string): Promise<void> {
    try {
      if (secureAvailable) await SecureStore.deleteItemAsync(key);
      else await AsyncStorage.removeItem(key);
    } catch {
      /* nothing to clean up */
    }
  },
};
