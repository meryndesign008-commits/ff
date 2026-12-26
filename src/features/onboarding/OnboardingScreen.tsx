import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { BrandMark } from '@/components/Brand';
import { Button, Icon, OptionRow, ProductImage, Screen, Text } from '@/components/ui';
import { COUNTRIES, COUNTRY_CODES, CURRENCIES } from '@/config/countries';
import { useContentWidth } from '@/hooks/useLayout';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { CountryCode, IconName } from '@/types';
import { haptics } from '@/utils/haptics';

const SLIDES: { icon: IconName; title: string; body: string; image: string }[] = [
  {
    icon: 'swap-horizontal',
    title: 'Two markets, one basket',
    body: 'Shop kente, shea and chocolate from Ghana alongside trainers, tech and tea from the UK - in a single checkout.',
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=70',
  },
  {
    icon: 'airplane-outline',
    title: 'Local or international, always clear',
    body: 'If an item ships from the same country as your address it is local. Otherwise choose Air (faster) or Sea (cheaper) and see duties upfront.',
    image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=70',
  },
  {
    icon: 'wallet-outline',
    title: 'Pay your way',
    body: 'Mobile Money and cards in Ghana. Cards, Apple Pay, Google Pay and PayPal in the UK. Prices in cedis or pounds - you choose.',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=70',
  },
];

/** Intro carousel followed by the "Where are you shopping from?" country choice. */
export default function OnboardingScreen() {
  const t = useTheme();
  const width = useContentWidth();
  const scroller = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [country, setCountry] = useState<CountryCode | undefined>(undefined);
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);
  const lastPage = SLIDES.length;

  const goTo = (index: number) => {
    scroller.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / width));

  const finish = (destination: '/(tabs)' | '/login') => {
    if (!country) return;
    haptics.success();
    completeOnboarding(country);
    router.replace('/(tabs)');
    if (destination === '/login') router.push('/login');
  };

  return (
    <Screen
      testID="onboarding"
      footer={
        <View style={{ gap: t.spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: t.spacing.xs }}>
            {[...SLIDES, null].map((_, i) => (
              <View key={i} style={{ width: i === page ? t.sizes.dot * 2.5 : t.sizes.dot, height: t.sizes.dot, borderRadius: t.radius.pill, backgroundColor: i === page ? t.colors.primary : t.colors.border }} />
            ))}
          </View>
          {page < lastPage ? (
            <View style={{ flexDirection: 'row', gap: t.spacing.md }}>
              <Button testID="onboarding-skip" label="Skip" variant="ghost" onPress={() => goTo(lastPage)} flex={1} />
              <Button testID="onboarding-next" label="Next" iconRight="arrow-forward" onPress={() => goTo(page + 1)} flex={2} />
            </View>
          ) : (
            <>
              <Button testID="onboarding-start" label="Start shopping" size="lg" fullWidth disabled={!country} onPress={() => finish('/(tabs)')} />
              <Button testID="onboarding-signin" label="I already have an account" variant="ghost" fullWidth disabled={!country} onPress={() => finish('/login')} />
            </>
          )}
        </View>
      }
    >
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd} scrollEventThrottle={32} style={{ flex: 1 }}>
        {SLIDES.map((slide) => (
          <View key={slide.title} style={{ width, padding: t.spacing.xxl, gap: t.spacing.xl, justifyContent: 'center' }}>
            <ProductImage uri={slide.image} requestWidth={width} aspectRatio={1.25} radius="xl" accessibilityLabel={slide.title} />
            <Icon name={slide.icon} size="xl" color="primary" />
            <Text variant="display">{slide.title}</Text>
            <Text color="textMuted">{slide.body}</Text>
          </View>
        ))}
        <ScrollView style={{ width }} contentContainerStyle={{ padding: t.spacing.xxl, gap: t.spacing.lg, flexGrow: 1, justifyContent: 'center' }}>
          <BrandMark size="md" />
          <Text variant="display" accessibilityRole="header">
            Where are you shopping from?
          </Text>
          <Text color="textMuted">We use this to set your currency and default delivery country. You can change both at any time.</Text>
          {page === lastPage || country
            ? COUNTRY_CODES.map((code, i) => (
                <Animated.View key={code} entering={FadeInUp.delay(i * t.motion.fast).duration(t.motion.base)}>
                  <OptionRow
                    testID={`onboarding-country-${code}`}
                    leading={COUNTRIES[code].flag}
                    label={COUNTRIES[code].name}
                    hint={`Prices in ${CURRENCIES[COUNTRIES[code].currency].name} (${CURRENCIES[COUNTRIES[code].currency].symbol})`}
                    selected={country === code}
                    onPress={() => setCountry(code)}
                  />
                </Animated.View>
              ))
            : null}
        </ScrollView>
      </ScrollView>
    </Screen>
  );
}
