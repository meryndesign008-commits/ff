import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { BrandMark } from '@/components/Brand';
import { Button, Card, Divider, FormInput, Icon, Input, Notice, Screen, Segmented, Text } from '@/components/ui';
import { DEMO_CREDENTIALS, mockNetworkConfig } from '@/config/commerce';
import { COUNTRIES } from '@/config/countries';
import { useLogin, useRequestPasswordReset, useResendOtp, useResetPassword, useSignup, useSocialLogin, useVerifyOtp } from '@/hooks/useAuth';
import { useNow } from '@/hooks/useLayout';
import { errorMessage } from '@/services/api';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';
import type { CountryCode } from '@/types';
import { forgotSchema, loginSchema, resetSchema, signupSchema, type ForgotForm, type LoginForm, type ResetForm, type SignupForm } from '@/utils/validation';

const RESEND_SECONDS = 30;

function useAfterAuth() {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  return () => {
    router.dismissTo('/(tabs)');
    if (redirect) router.push(redirect);
  };
}

function FormError({ error }: { error: unknown }) {
  return error ? <Notice tone="danger" icon="alert-circle-outline" message={errorMessage(error)} /> : null;
}

function SocialButtons({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const country = useSettingsStore((s) => s.shoppingCountry);
  const social = useSocialLogin();
  const start = (provider: 'google' | 'apple') => social.mutate({ provider, country }, { onSuccess: onDone });
  return (
    <View style={{ gap: t.spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}>
        <View style={{ flex: 1 }}>
          <Divider />
        </View>
        <Text variant="caption" color="textMuted">
          or continue with
        </Text>
        <View style={{ flex: 1 }}>
          <Divider />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: t.spacing.md }}>
        <Button testID="social-google" label="Google" icon="logo-google" variant="outline" flex={1} loading={social.isPending && social.variables?.provider === 'google'} disabled={social.isPending} onPress={() => start('google')} />
        <Button testID="social-apple" label="Apple" icon="logo-apple" variant="outline" flex={1} loading={social.isPending && social.variables?.provider === 'apple'} disabled={social.isPending} onPress={() => start('apple')} />
      </View>
      <Text variant="caption" color="textMuted" align="center">
        Simulated sign-in for this demo - no real Google or Apple account is used.
      </Text>
    </View>
  );
}

export function LoginScreen() {
  const t = useTheme();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const done = useAfterAuth();
  const login = useLogin();
  const { control, handleSubmit, setValue } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' }, mode: 'onTouched' });
  const submit = handleSubmit((values) => login.mutate(values, { onSuccess: done }));

  const fill = (who: 'gh' | 'uk') => {
    setValue('email', DEMO_CREDENTIALS[who].email, { shouldValidate: true });
    setValue('password', DEMO_CREDENTIALS[who].password, { shouldValidate: true });
  };

  return (
    <Screen title="Sign in" scroll padded keyboard testID="login-screen">
      <BrandMark size="md" />
      <View style={{ gap: t.spacing.xs }}>
        <Text variant="h1">Welcome back</Text>
        <Text color="textMuted">{redirect ? 'Sign in to check out. Your cart comes with you.' : 'Sign in to track orders, save addresses and check out faster.'}</Text>
      </View>
      <FormError error={login.error} />
      <FormInput control={control} name="email" label="Email" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="next" placeholder="you@example.com" />
      <FormInput control={control} name="password" label="Password" icon="lock-closed-outline" secureTextEntry autoComplete="password" returnKeyType="go" onSubmitEditing={submit} placeholder="Your password" />
      <Button testID="login-submit" label="Sign in" size="lg" fullWidth loading={login.isPending} onPress={submit} />
      <Button testID="login-forgot" label="Forgot password?" variant="ghost" style={{ alignSelf: 'center' }} onPress={() => router.push('/forgot-password')} />

      <Card gap="sm" testID="demo-credentials">
        <Text variant="overline" color="textMuted">
          DEMO ACCOUNTS - TAP TO FILL
        </Text>
        {(['gh', 'uk'] as const).map((who) => (
          <Pressable
            key={who}
            testID={`demo-fill-${who}`}
            accessibilityRole="button"
            accessibilityLabel={`Use the ${who === 'gh' ? 'Ghana' : 'UK'} demo account`}
            onPress={() => fill(who)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: t.sizes.touch }}
          >
            <Text variant="h2">{COUNTRIES[who === 'gh' ? 'GH' : 'UK'].flag}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">{DEMO_CREDENTIALS[who].email}</Text>
              <Text variant="caption" color="textMuted">{`Password: ${DEMO_CREDENTIALS[who].password} · ${who === 'gh' ? 'Ama in Accra, orders in every status' : 'Oliver in Manchester'}`}</Text>
            </View>
            <Icon name="arrow-down-circle-outline" color="primary" />
          </Pressable>
        ))}
      </Card>

      <SocialButtons onDone={done} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
        <Text color="textMuted">New here?</Text>
        <Button testID="login-signup" label="Create an account" variant="ghost" onPress={() => router.push({ pathname: '/signup', params: redirect ? { redirect } : {} })} />
      </View>
      <Button testID="login-guest" label="Continue as guest" variant="outline" fullWidth onPress={() => router.dismissTo('/(tabs)')} />
    </Screen>
  );
}

export function SignupScreen() {
  const t = useTheme();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const done = useAfterAuth();
  const signup = useSignup();
  const shoppingCountry = useSettingsStore((s) => s.shoppingCountry);
  const { control, handleSubmit, watch } = useForm<SignupForm>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', country: shoppingCountry, phone: '', password: '', acceptTerms: false },
    mode: 'onTouched',
  });
  const country = watch('country');
  const submit = handleSubmit((values) =>
    signup.mutate(
      { name: values.name, email: values.email, phone: values.phone, password: values.password, country: values.country },
      {
        onSuccess: (challenge) =>
          router.push({ pathname: '/otp', params: { challengeId: challenge.challengeId, destination: challenge.destination, ...(redirect ? { redirect } : {}) } }),
      },
    ),
  );

  return (
    <Screen title="Create account" scroll padded keyboard testID="signup-screen">
      <View style={{ gap: t.spacing.xs }}>
        <Text variant="h1">Join SankoBridge</Text>
        <Text color="textMuted">One account for shopping in Ghana and the UK.</Text>
      </View>
      <FormError error={signup.error} />
      <FormInput control={control} name="name" label="Full name" icon="person-outline" autoComplete="name" autoCapitalize="words" returnKeyType="next" placeholder="Ama Owusu" />
      <FormInput control={control} name="email" label="Email" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="next" placeholder="you@example.com" />
      <Controller
        control={control}
        name="country"
        render={({ field }) => (
          <View style={{ gap: t.spacing.xs }}>
            <Text variant="smallStrong" color="textMuted">
              Country
            </Text>
            <Segmented<CountryCode>
              testID="signup-country"
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'GH', label: 'Ghana', leading: COUNTRIES.GH.flag },
                { value: 'UK', label: 'United Kingdom', leading: COUNTRIES.UK.flag },
              ]}
            />
          </View>
        )}
      />
      <FormInput control={control} name="phone" label="Mobile number" icon="call-outline" keyboardType="phone-pad" autoComplete="tel" returnKeyType="next" placeholder={COUNTRIES[country].phonePlaceholder} helper={`We’ll text a verification code. Start with ${COUNTRIES[country].dialCode}.`} />
      <FormInput control={control} name="password" label="Password" icon="lock-closed-outline" secureTextEntry autoComplete="new-password" returnKeyType="done" placeholder="At least 8 characters" helper="Use 8+ characters with a letter and a number." />
      <Controller
        control={control}
        name="acceptTerms"
        render={({ field, fieldState }) => (
          <View style={{ gap: t.spacing.xs }}>
            <Pressable
              testID="signup-terms"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: field.value }}
              accessibilityLabel="I agree to the Terms and Privacy Policy"
              onPress={() => field.onChange(!field.value)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: t.sizes.touch }}
            >
              <Icon name={field.value ? 'checkbox' : 'square-outline'} size="lg" color={field.value ? 'primary' : 'textMuted'} />
              <Text variant="small" flex={1}>
                I agree to the{' '}
                <Text variant="smallStrong" color="primary" onPress={() => router.push('/legal/terms')}>
                  Terms
                </Text>{' '}
                and{' '}
                <Text variant="smallStrong" color="primary" onPress={() => router.push('/legal/privacy')}>
                  Privacy Policy
                </Text>
              </Text>
            </Pressable>
            {fieldState.error ? (
              <Text variant="caption" color="danger" accessibilityRole="alert">
                {fieldState.error.message}
              </Text>
            ) : null}
          </View>
        )}
      />
      <Button testID="signup-submit" label="Create account" size="lg" fullWidth loading={signup.isPending} onPress={submit} />
      <SocialButtons onDone={done} />
    </Screen>
  );
}

export function OtpScreen() {
  const t = useTheme();
  const { challengeId, destination } = useLocalSearchParams<{ challengeId: string; destination?: string }>();
  const done = useAfterAuth();
  const verify = useVerifyOtp();
  const resend = useResendOtp();
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState(() => Date.now());
  const now = useNow();
  const wait = Math.max(RESEND_SECONDS - Math.floor((now - sentAt) / 1000), 0);
  const { mutate, isPending, isSuccess } = verify;

  useEffect(() => {
    if (code.length === 6 && !isPending && !isSuccess) mutate({ challengeId, code }, { onSuccess: done, onError: () => setCode('') });
    // Submit automatically once the sixth digit is typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  return (
    <Screen title="Verify your number" scroll padded keyboard testID="otp-screen">
      <Icon name="chatbubble-ellipses-outline" size="xl" color="primary" />
      <View style={{ gap: t.spacing.xs }}>
        <Text variant="h1">Enter the 6-digit code</Text>
        <Text color="textMuted">{`We sent a code by SMS to ${destination ?? 'your phone'}.`}</Text>
      </View>
      <Notice tone="info" icon="information-circle-outline" title="Demo mode" message={`No SMS is really sent. Use code ${mockNetworkConfig.demoOtp}.`} />
      <FormError error={verify.error} />
      <Input
        testID="otp-input"
        label="Verification code"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        placeholder="••••••"
        style={{ ...t.typography.h1, letterSpacing: t.spacing.md, textAlign: 'center' }}
      />
      <Button testID="otp-submit" label="Verify" size="lg" fullWidth disabled={code.length !== 6} loading={isPending} onPress={() => mutate({ challengeId, code }, { onSuccess: done })} />
      <Button
        testID="otp-resend"
        label={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        variant="ghost"
        style={{ alignSelf: 'center' }}
        disabled={wait > 0 || resend.isPending}
        onPress={() => resend.mutate(challengeId, { onSuccess: () => setSentAt(Date.now()) })}
      />
    </Screen>
  );
}

export function ForgotPasswordScreen() {
  const t = useTheme();
  const request = useRequestPasswordReset();
  const reset = useResetPassword();
  const [sentTo, setSentTo] = useState<{ email: string; destination: string } | undefined>(undefined);
  const emailForm = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' }, mode: 'onTouched' });
  const resetForm = useForm<ResetForm>({ resolver: zodResolver(resetSchema), defaultValues: { code: '', password: '' }, mode: 'onTouched' });

  const sendCode = emailForm.handleSubmit(({ email }) =>
    request.mutate(email, { onSuccess: (challenge) => setSentTo({ email, destination: challenge.destination }) }),
  );
  const submitReset = resetForm.handleSubmit(({ code, password }) => {
    if (!sentTo) return;
    reset.mutate(
      { email: sentTo.email, code, password },
      {
        onSuccess: () => {
          toast.success('Password updated - sign in with your new password');
          router.dismissTo('/login');
        },
      },
    );
  });

  return (
    <Screen title="Reset password" scroll padded keyboard testID="forgot-screen">
      <Icon name="key-outline" size="xl" color="primary" />
      {!sentTo ? (
        <>
          <View style={{ gap: t.spacing.xs }}>
            <Text variant="h1">Forgot your password?</Text>
            <Text color="textMuted">Enter your email and we’ll send a 6-digit code to reset it.</Text>
          </View>
          <FormError error={request.error} />
          <FormInput control={emailForm.control} name="email" label="Email" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="send" onSubmitEditing={sendCode} placeholder="you@example.com" />
          <Button testID="forgot-send" label="Send reset code" size="lg" fullWidth loading={request.isPending} onPress={sendCode} />
        </>
      ) : (
        <>
          <View style={{ gap: t.spacing.xs }}>
            <Text variant="h1">Check your email</Text>
            <Text color="textMuted">{`If an account exists for ${sentTo.destination}, a code is on its way.`}</Text>
          </View>
          <Notice tone="info" icon="information-circle-outline" title="Demo mode" message={`No email is really sent. Use code ${mockNetworkConfig.demoOtp}.`} />
          <FormError error={reset.error} />
          <FormInput control={resetForm.control} name="code" label="6-digit code" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" placeholder="123456" />
          <FormInput control={resetForm.control} name="password" label="New password" icon="lock-closed-outline" secureTextEntry autoComplete="new-password" helper="Use 8+ characters with a letter and a number." placeholder="New password" />
          <Button testID="forgot-reset" label="Update password" size="lg" fullWidth loading={reset.isPending} onPress={submitReset} />
          <Button label="Use a different email" variant="ghost" style={{ alignSelf: 'center' }} onPress={() => setSentTo(undefined)} />
        </>
      )}
    </Screen>
  );
}
