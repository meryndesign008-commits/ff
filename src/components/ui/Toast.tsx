import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore, type ToastTone } from '@/store/toastStore';
import { useTheme, type ColorKey } from '@/theme';
import type { IconName } from '@/types';

import { Icon } from './Icon';
import { Text } from './Text';

const TONE: Record<ToastTone, { icon: IconName; color: ColorKey }> = {
  info: { icon: 'information-circle', color: 'textInverse' },
  success: { icon: 'checkmark-circle', color: 'textInverse' },
  warning: { icon: 'warning', color: 'textInverse' },
  error: { icon: 'alert-circle', color: 'textInverse' },
};

/** Global toast host. Mounted once in the root layout; supports an action such as "Undo". */
export function ToastHost() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToastStore((s) => s.toast);
  const hide = useToastStore((s) => s.hide);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => hide(toast.id), toast.actionLabel ? t.motion.toastWithAction : t.motion.toast);
    return () => clearTimeout(timer);
  }, [toast, hide, t.motion.toast, t.motion.toastWithAction]);

  if (!toast) return null;
  const tone = TONE[toast.tone];
  return (
    <View
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + t.sizes.tabBar + t.spacing.md, alignItems: 'center', paddingHorizontal: t.spacing.lg, pointerEvents: 'box-none' }}
    >
      <Animated.View
        key={toast.id}
        testID="toast"
        entering={FadeInDown.duration(t.motion.base)}
        exiting={FadeOutDown.duration(t.motion.fast)}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing.md,
          width: '100%',
          maxWidth: t.sizes.maxContentWidth - t.spacing.xxxl,
          minHeight: t.sizes.buttonMd,
          paddingVertical: t.spacing.md,
          paddingHorizontal: t.spacing.lg,
          borderRadius: t.radius.lg,
          backgroundColor: t.colors.surfaceInverse,
          boxShadow: t.elevation.lg,
        }}
      >
        <Icon name={tone.icon} color={tone.color} />
        <Text variant="small" color="textInverse" flex={1}>
          {toast.message}
        </Text>
        {toast.actionLabel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.actionLabel}
            hitSlop={t.spacing.md}
            onPress={() => {
              toast.onAction?.();
              hide(toast.id);
            }}
          >
            <Text variant="smallStrong" color="textInverse" style={{ textDecorationLine: 'underline' }}>
              {toast.actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
