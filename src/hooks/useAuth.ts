import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { api, clearSessionToken, errorMessage, loadSessionToken, setSessionToken } from '@/services/api';
import type { SignupInput } from '@/services/api/types';
import { useAuthStore } from '@/store/authStore';
import { useCheckoutStore } from '@/store/checkoutStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import type { AuthSession, CountryCode, User } from '@/types';

import { qk } from './queryClient';

/** Restores the session from secure storage once at app start. */
export function useBootstrapAuth(): void {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await loadSessionToken();
        const user = token ? await api.auth.me() : null;
        if (cancelled) return;
        if (user) useAuthStore.getState().setUser(user);
        else useAuthStore.getState().setGuest();
      } catch {
        if (!cancelled) useAuthStore.getState().setGuest();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
}

/** Stores the token, merges the guest cart into the account and refreshes session-scoped data. */
async function establishSession(session: AuthSession, queryClient: QueryClient): Promise<User> {
  await setSessionToken(session.token);
  useAuthStore.getState().setUser(session.user);
  try {
    await api.cart.mergeGuest();
  } catch {
    /* merging is best-effort; the account cart is still intact */
  }
  await queryClient.resetQueries({ queryKey: qk.me });
  return session.user;
}

async function endSession(queryClient: QueryClient): Promise<void> {
  await clearSessionToken();
  useAuthStore.getState().setGuest();
  useCheckoutStore.getState().reset();
  useSettingsStore.getState().setDelivery(useSettingsStore.getState().deliveryCountry, undefined);
  await queryClient.resetQueries({ queryKey: qk.me });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => establishSession(await api.auth.login(email, password), queryClient),
    onSuccess: (user) => toast.success(`Welcome back, ${user.name.split(' ')[0]}`),
  });
}

export function useSocialLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ provider, country }: { provider: 'google' | 'apple'; country: CountryCode }) =>
      establishSession(await api.auth.socialLogin(provider, country), queryClient),
    onSuccess: (user) => toast.success(`Signed in as ${user.name}`),
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useSignup() {
  return useMutation({ mutationFn: (input: SignupInput) => api.auth.signup(input) });
}

export function useVerifyOtp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ challengeId, code }: { challengeId: string; code: string }) => establishSession(await api.auth.verifyOtp(challengeId, code), queryClient),
    onSuccess: (user) => toast.success(`Akwaaba, ${user.name.split(' ')[0]}! Your account is ready.`),
  });
}

export function useResendOtp() {
  return useMutation({
    mutationFn: (challengeId: string) => api.auth.resendOtp(challengeId),
    onSuccess: () => toast.info('A new code is on its way'),
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => api.auth.requestPasswordReset(email) });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ email, code, password }: { email: string; code: string; password: string }) => api.auth.resetPassword(email, code, password),
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (patch: Pick<User, 'name' | 'email' | 'phone'>) => api.auth.updateProfile(patch),
    onSuccess: (user) => {
      useAuthStore.getState().setUser(user);
      toast.success('Profile updated');
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.auth.logout().catch(() => undefined);
      await endSession(queryClient);
    },
    onSuccess: () => toast.info('You’ve been signed out'),
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.auth.deleteAccount();
      await endSession(queryClient);
    },
    onSuccess: () => toast.info('Your account and data have been deleted'),
    onError: (error) => toast.error(errorMessage(error)),
  });
}
