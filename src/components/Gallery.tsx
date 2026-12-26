import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal as RNModal, Pressable, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, ProductImage, sizedImage, Text } from '@/components/ui';
import { useContentWidth } from '@/hooks/useLayout';
import { useTheme } from '@/theme';

const MAX_ZOOM = 4;

/** One zoomable page: pinch to zoom, drag to pan while zoomed, double-tap to toggle 2.5x. */
function ZoomableImage({ uri, width, height, label }: { uri: string; width: number; height: number; label: string }) {
  const t = useTheme();
  const scale = useSharedValue(1);
  const saved = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const reset = () => {
    scale.value = withTiming(1, { duration: t.motion.base });
    saved.value = 1;
    tx.value = withTiming(0, { duration: t.motion.base });
    ty.value = withTiming(0, { duration: t.motion.base });
  };

  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onUpdate((e) => {
      scale.value = Math.max(1, Math.min(MAX_ZOOM, saved.value * e.scale));
    })
    .onEnd(() => {
      saved.value = scale.value;
      if (scale.value <= 1.05) reset();
    });

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minPointers(1)
    .manualActivation(false)
    .activeOffsetX([-12, 12])
    .activeOffsetY([-12, 12])
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      if (saved.value <= 1) return;
      const maxX = (width * (saved.value - 1)) / 2;
      const maxY = (height * (saved.value - 1)) / 2;
      tx.value = Math.max(-maxX, Math.min(maxX, startX.value + e.translationX));
      ty.value = Math.max(-maxY, Math.min(maxY, startY.value + e.translationY));
    });

  const doubleTap = Gesture.Tap()
    .runOnJS(true)
    .numberOfTaps(2)
    .onEnd(() => {
      if (saved.value > 1) {
        reset();
      } else {
        scale.value = withTiming(2.5, { duration: t.motion.base });
        saved.value = 2.5;
      }
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }] }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, Gesture.Exclusive(doubleTap, pan))}>
      <Animated.View style={[{ width, height, alignItems: 'center', justifyContent: 'center' }, style]}>
        <Image source={{ uri: sizedImage(uri, width * 2) }} contentFit="contain" accessibilityLabel={label} style={{ width, height }} />
      </Animated.View>
    </GestureDetector>
  );
}

interface GalleryProps {
  images: string[];
  title: string;
  /** Index to show (e.g. when a variant selects its own photo). */
  index: number;
  onIndexChange: (index: number) => void;
}

/** Swipeable product gallery with page dots and a fullscreen pinch-to-zoom viewer. */
export function Gallery({ images, title, index, onIndexChange }: GalleryProps) {
  const t = useTheme();
  const width = useContentWidth();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [fullscreen, setFullscreen] = useState(false);
  const height = Math.min(width, t.sizes.gallery);

  const onScroll = (pageWidth: number) => (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    if (next !== index && next >= 0 && next < images.length) onIndexChange(next);
  };

  const dots = (onDark: boolean) => (
    <View style={{ flexDirection: 'row', gap: t.spacing.xs, justifyContent: 'center' }}>
      {images.map((uri, i) => (
        <View
          key={uri + i}
          style={{
            width: i === index ? t.sizes.dot * 2.5 : t.sizes.dot,
            height: t.sizes.dot,
            borderRadius: t.radius.pill,
            backgroundColor: i === index ? (onDark ? t.colors.white : t.colors.primary) : onDark ? t.colors.borderStrong : t.colors.border,
          }}
        />
      ))}
    </View>
  );

  return (
    <View testID="gallery" style={{ gap: t.spacing.sm }}>
      <ScrollView
        key={`inline-${index >= images.length ? 0 : 'ok'}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: index * width, y: 0 }}
        onMomentumScrollEnd={onScroll(width)}
        onScrollEndDrag={onScroll(width)}
        scrollEventThrottle={32}
        accessibilityRole="adjustable"
        accessibilityLabel={`${title} photos, ${index + 1} of ${images.length}`}
      >
        {images.map((uri, i) => (
          <Pressable key={uri + i} onPress={() => setFullscreen(true)} accessibilityRole="imagebutton" accessibilityLabel={`${title}, photo ${i + 1} of ${images.length}. Opens fullscreen`}>
            <ProductImage uri={uri} requestWidth={width} width={width} height={height} priority={i === 0 ? 'high' : 'normal'} />
          </Pressable>
        ))}
      </ScrollView>
      {images.length > 1 ? dots(false) : null}

      <RNModal visible={fullscreen} animationType="fade" onRequestClose={() => setFullscreen(false)} statusBarTranslucent>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.colors.black }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: index * window.width, y: 0 }}
            onMomentumScrollEnd={onScroll(window.width)}
            onScrollEndDrag={onScroll(window.width)}
          >
            {images.map((uri, i) => (
              <ZoomableImage key={uri + i} uri={uri} width={window.width} height={window.height} label={`${title}, photo ${i + 1}`} />
            ))}
          </ScrollView>
          <View style={{ position: 'absolute', top: insets.top + t.spacing.sm, left: t.spacing.md, right: t.spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="smallStrong" style={{ color: t.colors.white }}>
              {`${index + 1} / ${images.length} · pinch or double-tap to zoom`}
            </Text>
            <IconButton testID="gallery-close" icon="close" accessibilityLabel="Close fullscreen photos" color="white" onPress={() => setFullscreen(false)} />
          </View>
          <View style={{ position: 'absolute', bottom: insets.bottom + t.spacing.lg, left: 0, right: 0 }}>{dots(true)}</View>
        </GestureHandlerRootView>
      </RNModal>
    </View>
  );
}
