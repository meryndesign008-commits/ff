import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { SlideInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { IconButton } from './Button';
import { Text } from './Text';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  testID?: string;
}

const DISMISS_DISTANCE = 90;

/** Modal bottom sheet with a draggable handle, scrim, safe-area padding and keyboard avoidance. */
export function BottomSheet({ visible, onClose, title, children, footer, testID }: BottomSheetProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const drag = useSharedValue(0);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onUpdate((e) => {
      drag.value = Math.max(e.translationY, 0);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE) onClose();
      drag.value = withSpring(0, t.motion.spring);
    });

  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.value }] }));

  return (
    <RNModal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            onPress={onClose}
            style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: t.colors.overlay }}
          />
          <Animated.View
            testID={testID}
            entering={SlideInDown.duration(t.motion.base)}
            accessibilityViewIsModal
            style={[
              {
                alignSelf: 'center',
                width: '100%',
                maxWidth: t.sizes.maxContentWidth,
                maxHeight: height * t.sizes.sheetMaxHeightPct,
                backgroundColor: t.colors.background,
                borderTopLeftRadius: t.radius.xl,
                borderTopRightRadius: t.radius.xl,
                paddingBottom: Math.max(insets.bottom, t.spacing.lg),
                boxShadow: t.elevation.lg,
              },
              dragStyle,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View>
                <View style={{ alignItems: 'center', paddingTop: t.spacing.sm, paddingBottom: t.spacing.xs }}>
                  <View style={{ width: t.sizes.handleWidth, height: t.sizes.handleHeight, borderRadius: t.radius.pill, backgroundColor: t.colors.borderStrong }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: t.spacing.lg, paddingRight: t.spacing.xs }}>
                  <Text variant="h3" flex={1} accessibilityRole="header">
                    {title ?? ''}
                  </Text>
                  <IconButton icon="close" onPress={onClose} accessibilityLabel="Close" />
                </View>
              </View>
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg, gap: t.spacing.md }}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View style={{ paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md, borderTopWidth: t.sizes.hairline, borderTopColor: t.colors.border }}>
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </RNModal>
  );
}
