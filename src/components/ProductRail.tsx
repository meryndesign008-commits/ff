import { memo, useCallback } from 'react';
import { FlatList, View } from 'react-native';

import { RailSkeleton, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme';
import type { Product } from '@/types';

import { ProductCard } from './ProductCard';

interface ProductRailProps {
  title: string;
  subtitle?: string;
  products?: Product[];
  loading?: boolean;
  onSeeAll?: () => void;
  right?: React.ReactNode;
  testID?: string;
}

const keyExtractor = (p: Product) => p.id;

/** Horizontal, virtualised product carousel with a section header. Hides itself when empty. */
export const ProductRail = memo(function ProductRail({ title, subtitle, products, loading, onSeeAll, right, testID }: ProductRailProps) {
  const t = useTheme();
  const renderItem = useCallback(({ item }: { item: Product }) => <ProductCard product={item} width={t.sizes.railCard} />, [t.sizes.railCard]);
  if (!loading && !products?.length) return null;
  return (
    <View testID={testID} style={{ gap: t.spacing.md }}>
      <SectionHeader title={title} subtitle={subtitle} actionLabel={onSeeAll ? 'See all' : undefined} onAction={onSeeAll} right={right} />
      {loading && !products ? (
        <RailSkeleton />
      ) : (
        <FlatList
          horizontal
          data={products}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={5}
          contentContainerStyle={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}
        />
      )}
    </View>
  );
});
