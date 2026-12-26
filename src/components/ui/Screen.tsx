import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsOffline } from '@/hooks/useLayout';
import { useTheme } from '@/theme';

import { IconButton } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export function goBack(fallback: string = '/(tabs)') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

interface HeaderProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  left?: ReactNode;
}

export function Header({ title, subtitle, back = true, onBack, right, left }: HeaderProps) {
  const t = useTheme();
  return (
    <View style={{ minHeight: t.sizes.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.spacing.xs, gap: t.spacing.xs }}>
      {back ? <IconButton icon="chevron-back" accessibilityLabel="Go back" onPress={onBack ?? (() => goBack())} testID="header-back" /> : <View style={{ width: t.spacing.md }} />}
      {left}
      <View style={{ flex: 1 }}>
        {title ? (
          <Text variant="h3" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Slim banner shown on every screen while offline. */
export function OfflineBanner() {
  const t = useTheme();
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <View
      testID="offline-banner"
      accessibilityRole="alert"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.xs, backgroundColor: t.colors.warningSoft }}
    >
      <Icon name="cloud-offline-outline" size="sm" color="warning" />
      <Text variant="caption" color="warning">
        You’re offline - showing saved data
      </Text>
    </View>
  );
}

interface ScreenProps extends HeaderProps {
  children: ReactNode;
  /** Render the standard header. Defaults to true when a title is provided. */
  header?: boolean;
  scroll?: boolean;
  padded?: boolean;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboard?: boolean;
  /** Set false when a parent (tab bar) already handles the bottom inset. */
  bottomInset?: boolean;
  testID?: string;
}

/** Page scaffold: safe areas, header, offline banner, optional scroll, pull-to-refresh, sticky footer, keyboard avoidance. */
export function Screen({
  children, header, scroll = false, padded = false, footer, refreshing, onRefresh, keyboard = false, bottomInset = true, testID,
  ...headerProps
}: ScreenProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const showHeader = header ?? Boolean(headerProps.title);
  const padding = padded ? { padding: t.spacing.lg, gap: t.spacing.lg } : undefined;
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[padding, { paddingBottom: t.spacing.xxxl, flexGrow: 1 }]}
      refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={t.colors.primary} colors={[t.colors.primary]} /> : undefined}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padding]}>{children}</View>
  );
  const content = (
    <View testID={testID} style={{ flex: 1, backgroundColor: t.colors.background, paddingTop: insets.top }}>
      {showHeader ? <Header {...headerProps} /> : null}
      <OfflineBanner />
      {body}
      {footer ? (
        <View
          style={{
            paddingHorizontal: t.spacing.lg,
            paddingTop: t.spacing.md,
            paddingBottom: Math.max(bottomInset ? insets.bottom : 0, t.spacing.md),
            borderTopWidth: t.sizes.hairline,
            borderTopColor: t.colors.border,
            backgroundColor: t.colors.surface,
          }}
        >
          {footer}
        </View>
      ) : bottomInset ? (
        <View style={{ height: insets.bottom }} />
      ) : null}
    </View>
  );
  if (!keyboard) return content;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {content}
    </KeyboardAvoidingView>
  );
}
