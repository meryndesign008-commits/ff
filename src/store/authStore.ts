import { create } from 'zustand';

import type { User } from '@/types';

interface AuthState {
  status: 'loading' | 'guest' | 'authenticated';
  user?: User;
  setUser: (user: User) => void;
  setGuest: () => void;
}

/** In-memory mirror of the session. The token itself lives in SecureStore (see services/api/session). */
export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: undefined,
  setUser: (user) => set({ user, status: 'authenticated' }),
  setGuest: () => set({ user: undefined, status: 'guest' }),
}));

export const useIsAuthenticated = (): boolean => useAuthStore((s) => s.status === 'authenticated');
