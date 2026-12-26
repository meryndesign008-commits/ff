import { router, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { BrandMark } from '@/components/Brand';
import { DeliverTo } from '@/components/DeliverTo';
import { ProductRail } from '@/components/ProductRail';
import { Badge, ErrorState, Icon, IconButton, PressableScale, ProductImage, RailSkeleton, Screen, SectionHeader, Segmented, Skeleton, Text } from '@/components/ui';
import { COUNTRIES, otherCountry } from '@/config/countries';
import { useWishlist } from '@/hooks/useCart';
import { useCategories, useHomeFeed, useProductsByIds } from '@/hooks/useCatalog';
import { useContentWidth, useNow } from '@/hooks/useLayout';
import { useUnreadCount } from '@/hooks/useOrders';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { Category, OriginFilter, Promo } from '@/types';
import { pad2 } from '@/utils/format';

export function Countdown({ endAt }: { endAt: string }) {
  const t = useTheme();
  const now = useNow();
  const remaining = Math.max(new Date(endAt).getTime() - now, 0);
  const h = Math.floor(remaining / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  const s = Math.floor((remaining % 60_000) / 1000);
  return (
    <View
      testID="flash-countdown"
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`Deals end in ${h} hours ${m} minutes`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}
    >
      <Icon name="time-outline" size="sm" color="primary" />
      {[h, m, s].map((unit, i) => (
        <View key={i} style={{ minWidth: t.spacing.xxl + t.spacing.xs, paddingVertical: t.spacing.xxs, borderRadius: t.radius.xs, backgroundColor: t.colors.surfaceInverse, alignItems: 'center' }}>
          <Text variant="smallStrong" color="textInverse">
            {pad2(unit)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const PromoCarousel = memo(function PromoCarousel({ promos }: { promos: Promo[] }) {
  const t = useTheme();
  const width = useContentWidth();
  const cardWidth = width - t.spacing.lg * 2;
  const scroller = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const snap = cardWidth + t.spacing.md;

  useEffect(() => {
    if (promos.length < 2) return undefined;
    const timer = setInterval(() => {
      const next = (indexRef.current + 1) % promos.length;
      indexRef.current = next;
      setIndex(next);
      scroller.current?.scrollTo({ x: next * snap, animated: true });
    }, t.motion.carousel);
    return () => clearInterval(timer);
  }, [promos.length, snap, t.motion.carousel]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.max(0, Math.min(promos.length - 1, Math.round(e.nativeEvent.contentOffset.x / snap)));
    indexRef.current = next;
    setIndex(next);
  };

  return (
    <View testID="promo-carousel" style={{ gap: t.spacing.sm }}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={snap}
        decelerationRate="fast"
        onMomentumScrollEnd={onScrollEnd}
        onScrollEndDrag={onScrollEnd}
        contentContainerStyle={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}
      >
        {promos.map((promo) => (
          <PressableScale
            key={promo.id}
            testID={`promo-${promo.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${promo.title}. ${promo.subtitle}. ${promo.cta}`}
            onPress={() => router.push(promo.link as Href)}
            style={{ width: cardWidth, height: t.sizes.banner, borderRadius: t.radius.xl, overflow: 'hidden', backgroundColor: t.colors.surfaceInverse }}
          >
            <ProductImage uri={promo.image} requestWidth={cardWidth} height="100%" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: t.opacity.disabled }} />
            <View style={{ flex: 1, padding: t.spacing.lg, justifyContent: 'flex-end', gap: t.spacing.xs }}>
              <Text variant="h1" style={{ color: t.colors.white }}>
                {promo.title}
              </Text>
              <Text variant="small" style={{ color: t.colors.white }}>
                {promo.subtitle}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, marginTop: t.spacing.xs }}>
                <Text variant="smallStrong" style={{ color: t.colors.white }}>
                  {promo.cta}
                </Text>
                <Icon name="arrow-forward" size="sm" color="white" />
              </View>
            </View>
          </PressableScale>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: t.spacing.xs }}>
        {promos.map((p, i) => (
          <View key={p.id} style={{ width: i === index ? t.sizes.dot * 2.5 : t.sizes.dot, height: t.sizes.dot, borderRadius: t.radius.pill, backgroundColor: i === index ? t.colors.primary : t.colors.border }} />
        ))}
      </View>
    </View>
  );
});

const CategoryStrip = memo(function CategoryStrip({ categories }: { categories?: Category[] }) {
  const t = useTheme();
  const renderItem = useCallback(
    ({ item }: { item: Category }) => (
      <PressableScale
        testID={`home-category-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Browse ${item.name}`}
        onPress={() => router.push({ pathname: '/search', params: { category: item.id } })}
        style={{ width: t.sizes.categoryTile + t.spacing.lg, alignItems: 'center', gap: t.spacing.xs }}
      >
        <ProductImage uri={item.image} requestWidth={t.sizes.categoryTile} width={t.sizes.categoryTile} height={t.sizes.categoryTile} radius="pill" fallbackIcon={item.icon} />
        <Text variant="caption" align="center" numberOfLines={2}>
          {item.name}
        </Text>
      </PressableScale>
    ),
    [t],
  );
  return (
    <View style={{ gap: t.spacing.md }}>
      <SectionHeader title="Shop by category" actionLabel="All" onAction={() => router.push('/categories')} />
      {categories ? (
        <FlatList horizontal data={categories} keyExtractor={(c) => c.id} renderItem={renderItem} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.sm }} />
      ) : (
        <View style={{ flexDirection: 'row', gap: t.spacing.lg, paddingHorizontal: t.spacing.lg }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width={t.sizes.categoryTile} height={t.sizes.categoryTile} radius="pill" />
          ))}
        </View>
      )}
    </View>
  );
});

export default function HomeScreen() {
  const t = useTheme();
  const [origin, setOrigin] = useState<OriginFilter>('ALL');
  const deliveryCountry = useSettingsStore((s) => s.deliveryCountry);
  const recentIds = useSettingsStore((s) => s.recentlyViewed);
  const user = useAuthStore((s) => s.user);
  const feed = useHomeFeed(origin);
  const categories = useCategories();
  const recent = useProductsByIds(recentIds);
  const wishlist = useWishlist();
  const unread = useUnreadCount();
  const [refreshing, setRefreshing] = useState(false);
  const abroad = otherCountry(deliveryCountry);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([feed.refetch(), categories.refetch(), recentIds.length ? recent.refetch() : Promise.resolve()]);
    setRefreshing(false);
  };

  const seeAll = (params: Record<string, string>) => () => router.push({ pathname: '/search', params: { ...(origin !== 'ALL' ? { origin } : {}), ...params } });
  const data = feed.data;
  const loading = feed.isPending;

  return (
    <Screen scroll bottomInset={false} refreshing={refreshing} onRefresh={refresh} testID="home-screen">
      <View style={{ gap: t.spacing.xl, paddingTop: t.spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: t.spacing.lg, paddingRight: t.spacing.xs, gap: t.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <DeliverTo />
          </View>
          <IconButton testID="home-wishlist" icon="heart-outline" accessibilityLabel="Wishlist" badge={wishlist.data?.length} onPress={() => router.push('/wishlist')} />
          <IconButton testID="home-notifications" icon="notifications-outline" accessibilityLabel="Notifications" badge={unread} onPress={() => router.push('/notifications')} />
        </View>

        <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}>
            <BrandMark size="md" />
            <View style={{ flex: 1 }}>
              <Text variant="h1">{user ? `Akwaaba, ${user.name.split(' ')[0]}` : 'Akwaaba'}</Text>
              <Text variant="small" color="textMuted">
                Shop Ghana and the UK in one basket
              </Text>
            </View>
          </View>
          <Pressable
            testID="home-search"
            accessibilityRole="search"
            accessibilityLabel="Search products, brands and sellers"
            onPress={() => router.push('/search')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, minHeight: t.sizes.inputHeight, paddingHorizontal: t.spacing.md, borderRadius: t.radius.pill, borderWidth: t.sizes.hairline, borderColor: t.colors.border, backgroundColor: t.colors.surface }}
          >
            <Icon name="search" color="textMuted" />
            <Text color="textMuted" flex={1}>
              Search kente, trainers, shea butter…
            </Text>
          </Pressable>
        </View>

        {feed.isError && !data ? (
          <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
        ) : (
          <>
            {data ? <PromoCarousel promos={data.promos} /> : <View style={{ paddingHorizontal: t.spacing.lg }}><Skeleton height={t.sizes.banner} radius="xl" /></View>}

            <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.sm }}>
              <Text variant="overline" color="textMuted">
                SHOW PRODUCTS
              </Text>
              <Segmented<OriginFilter>
                testID="origin-switch"
                value={origin}
                onChange={setOrigin}
                options={[
                  { value: 'ALL', label: 'All' },
                  { value: 'GH', label: 'From Ghana', leading: COUNTRIES.GH.flag },
                  { value: 'UK', label: 'From UK', leading: COUNTRIES.UK.flag },
                ]}
              />
            </View>

            <CategoryStrip categories={categories.data} />

            <ProductRail
              testID="rail-flash"
              title="Flash deals"
              products={data?.flashDeals}
              loading={loading}
              onSeeAll={seeAll({ deals: '1' })}
              right={data ? <Countdown endAt={data.flashDealsEndAt} /> : undefined}
            />
            <ProductRail testID="rail-near" title="Available near you" subtitle={`Local delivery in ${COUNTRIES[deliveryCountry].name} - no customs, no duties`} products={data?.nearYou} loading={loading} onSeeAll={() => router.push({ pathname: '/search', params: { origin: deliveryCountry, local: '1' } })} />
            <ProductRail testID="rail-abroad" title={`Shipped from ${COUNTRIES[abroad].shortName}`} subtitle="By air in about a week, or by sea for less" products={data?.shippedFromAbroad} loading={loading} onSeeAll={() => router.push({ pathname: '/search', params: { origin: abroad, ships: '1' } })} />
            <ProductRail testID="rail-trending" title="Trending now" products={data?.trending} loading={loading} onSeeAll={seeAll({ sort: 'popularity' })} />
            <ProductRail testID="rail-new" title="New arrivals" products={data?.newArrivals} loading={loading} onSeeAll={seeAll({ sort: 'newest' })} />
            <ProductRail testID="rail-recommended" title="Recommended for you" subtitle="Top rated by shoppers on both sides" products={data?.recommended} loading={loading} onSeeAll={seeAll({ sort: 'rating' })} />
            {recentIds.length ? (recent.data ? <ProductRail testID="rail-recent" title="Recently viewed" products={recent.data} /> : <RailSkeleton />) : null}

            {data && !loading && !data.trending.length ? (
              <View style={{ paddingHorizontal: t.spacing.lg }}>
                <Badge label="No products for this filter" tone="neutral" icon="information-circle-outline" />
              </View>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
