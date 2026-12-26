import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { RefreshControl, View } from 'react-native';

import { ErrorState, Icon, IconButton, PressableScale, ProductGridSkeleton, ProductImage, Screen, Text } from '@/components/ui';
import { useCategories } from '@/hooks/useCatalog';
import { useGridItemWidth } from '@/hooks/useLayout';
import { useTheme } from '@/theme';
import type { Category } from '@/types';

type CategoryRow = Category & { productCount: number };

export default function CategoriesScreen() {
  const t = useTheme();
  const width = useGridItemWidth();
  const { data, isPending, isError, error, refetch, isRefetching } = useCategories();

  const renderItem = useCallback(
    ({ item }: { item: CategoryRow }) => (
      <View style={{ paddingHorizontal: t.spacing.md / 2, paddingBottom: t.spacing.md }}>
        <PressableScale
          testID={`category-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${item.productCount} products. ${item.blurb}`}
          onPress={() => router.push({ pathname: '/search', params: { category: item.id } })}
          style={{ borderRadius: t.radius.lg, overflow: 'hidden', backgroundColor: t.colors.surface, borderWidth: t.sizes.hairline, borderColor: t.colors.border }}
        >
          <ProductImage uri={item.image} requestWidth={width} aspectRatio={1.4} fallbackIcon={item.icon} />
          <View style={{ padding: t.spacing.md, gap: t.spacing.xxs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
              <Icon name={item.icon} size="sm" color="primary" />
              <Text variant="bodyStrong" numberOfLines={1} flex={1}>
                {item.name}
              </Text>
            </View>
            <Text variant="caption" color="textMuted" numberOfLines={2} style={{ minHeight: t.typography.caption.lineHeight * 2 }}>
              {item.blurb}
            </Text>
            <Text variant="caption" color="textMuted">{`${item.productCount} products`}</Text>
          </View>
        </PressableScale>
      </View>
    ),
    [t, width],
  );

  return (
    <Screen title="Categories" back={false} bottomInset={false} testID="categories-screen" right={<IconButton icon="search" accessibilityLabel="Search" onPress={() => router.push('/search')} />}>
      {isPending ? (
        <ProductGridSkeleton />
      ) : isError && !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <FlashList
          data={data}
          numColumns={2}
          keyExtractor={(c) => c.id}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={t.colors.primary} />}
          contentContainerStyle={{ paddingHorizontal: t.spacing.lg - t.spacing.md / 2, paddingTop: t.spacing.sm, paddingBottom: t.spacing.xxl }}
        />
      )}
    </Screen>
  );
}
