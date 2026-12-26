import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';

import { ProductCard } from '@/components/ProductCard';
import { BottomSheet, Button, Chip, EmptyState, ErrorState, goBack, Icon, IconButton, Input, OfflineBanner, OptionRow, ProductGridSkeleton, Segmented, SwitchRow, Text } from '@/components/ui';
import { COUNTRIES, CURRENCIES } from '@/config/countries';
import { useBrands, useCategories, usePopularSearches, useProductSearch, useSuggestions, type ProductFilters } from '@/hooks/useCatalog';
import { useDebouncedValue } from '@/hooks/useLayout';
import { useCurrency, useDeliveryCountry, useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { OriginFilter, Product, ProductSort } from '@/types';
import { formatMoney, parseMajorToMinor } from '@/utils/money';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SORTS: { value: ProductSort; label: string; hint: string }[] = [
  { value: 'relevance', label: 'Relevance', hint: 'Best match for your search' },
  { value: 'newest', label: 'Newest', hint: 'Recently listed first' },
  { value: 'price_asc', label: 'Price: low to high', hint: 'In your display currency' },
  { value: 'price_desc', label: 'Price: high to low', hint: 'In your display currency' },
  { value: 'rating', label: 'Rating', hint: 'Highest rated first' },
  { value: 'popularity', label: 'Popularity', hint: 'Most bought first' },
];

interface Filters {
  origin: OriginFilter;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  brands: string[];
  minRating?: number;
  discountedOnly: boolean;
  inStockOnly: boolean;
  localOnly: boolean;
  shipsToMe: boolean;
  flashDealsOnly: boolean;
}

const EMPTY: Filters = { origin: 'ALL', brands: [], discountedOnly: false, inStockOnly: false, localOnly: false, shipsToMe: false, flashDealsOnly: false };

function FilterSheet({ visible, onClose, value, onApply }: { visible: boolean; onClose: () => void; value: Filters; onApply: (f: Filters) => void }) {
  const t = useTheme();
  const currency = useCurrency();
  const delivery = useDeliveryCountry();
  const categories = useCategories();
  const brands = useBrands();
  const [draft, setDraft] = useState(value);
  const [min, setMin] = useState(value.minPrice !== undefined ? String(value.minPrice / 100) : '');
  const [max, setMax] = useState(value.maxPrice !== undefined ? String(value.maxPrice / 100) : '');
  const [allBrands, setAllBrands] = useState(false);
  const patch = (p: Partial<Filters>) => setDraft((d) => ({ ...d, ...p }));
  const minMinor = parseMajorToMinor(min);
  const maxMinor = parseMajorToMinor(max);
  const priceError = minMinor !== undefined && maxMinor !== undefined && minMinor > maxMinor ? 'Minimum is higher than maximum' : undefined;
  const brandList = allBrands ? (brands.data ?? []) : (brands.data ?? []).slice(0, 10);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      testID="filter-sheet"
      footer={
        <View style={{ flexDirection: 'row', gap: t.spacing.md }}>
          <Button testID="filters-reset" label="Reset" variant="outline" flex={1} onPress={() => { setDraft(EMPTY); setMin(''); setMax(''); }} />
          <Button testID="filters-apply" label="Show results" flex={2} disabled={Boolean(priceError)} onPress={() => { onApply({ ...draft, minPrice: minMinor, maxPrice: maxMinor }); onClose(); }} />
        </View>
      }
    >
      <Text variant="smallStrong" color="textMuted">Ships from</Text>
      <Segmented<OriginFilter>
        testID="filter-origin"
        value={draft.origin}
        onChange={(origin) => patch({ origin })}
        options={[{ value: 'ALL', label: 'All' }, { value: 'GH', label: 'Ghana', leading: COUNTRIES.GH.flag }, { value: 'UK', label: 'UK', leading: COUNTRIES.UK.flag }]}
      />
      <Text variant="smallStrong" color="textMuted">Category</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
        {(categories.data ?? []).map((c) => (
          <Chip key={c.id} label={c.name} selected={draft.categoryId === c.id} onPress={() => patch({ categoryId: draft.categoryId === c.id ? undefined : c.id })} />
        ))}
      </View>
      <Text variant="smallStrong" color="textMuted">{`Price (${CURRENCIES[currency].symbol})`}</Text>
      <View style={{ flexDirection: 'row', gap: t.spacing.md }}>
        <View style={{ flex: 1 }}><Input testID="filter-min" placeholder="Min" keyboardType="decimal-pad" value={min} onChangeText={setMin} accessibilityLabel="Minimum price" /></View>
        <View style={{ flex: 1 }}><Input testID="filter-max" placeholder="Max" keyboardType="decimal-pad" value={max} onChangeText={setMax} accessibilityLabel="Maximum price" error={priceError} /></View>
      </View>
      <Text variant="smallStrong" color="textMuted">Rating</Text>
      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        {[4.5, 4, 3].map((r) => (
          <Chip key={r} icon="star" label={`${r}+`} selected={draft.minRating === r} onPress={() => patch({ minRating: draft.minRating === r ? undefined : r })} />
        ))}
      </View>
      <Text variant="smallStrong" color="textMuted">Brand</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
        {brandList.map((b) => (
          <Chip key={b} label={b} selected={draft.brands.includes(b)} onPress={() => patch({ brands: draft.brands.includes(b) ? draft.brands.filter((x) => x !== b) : [...draft.brands, b] })} />
        ))}
        {(brands.data?.length ?? 0) > 10 ? <Chip label={allBrands ? 'Show fewer' : `+${(brands.data?.length ?? 0) - 10} more`} icon={allBrands ? 'chevron-up' : 'chevron-down'} onPress={() => setAllBrands((v) => !v)} /> : null}
      </View>
      <View style={{ marginHorizontal: -t.spacing.lg }}>
        <SwitchRow testID="filter-discount" title="On sale" subtitle="Only discounted items" value={draft.discountedOnly} onChange={(discountedOnly) => patch({ discountedOnly })} />
        <SwitchRow testID="filter-deals" title="Flash deals" subtitle="Today’s limited-time offers" value={draft.flashDealsOnly} onChange={(flashDealsOnly) => patch({ flashDealsOnly })} />
        <SwitchRow testID="filter-stock" title="In stock" subtitle="Hide sold-out items" value={draft.inStockOnly} onChange={(inStockOnly) => patch({ inStockOnly })} />
        <SwitchRow testID="filter-local" title="Local only" subtitle={`Ships from ${COUNTRIES[delivery].name} - no customs`} value={draft.localOnly} onChange={(localOnly) => patch({ localOnly })} />
        <SwitchRow testID="filter-ships" title="Ships to my country" subtitle={`Can be delivered to ${COUNTRIES[delivery].name}`} value={draft.shipsToMe} onChange={(shipsToMe) => patch({ shipsToMe })} />
      </View>
    </BottomSheet>
  );
}

export default function SearchScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string; category?: string; origin?: string; deals?: string; local?: string; ships?: string; sort?: string }>();
  const currency = useCurrency();
  const delivery = useDeliveryCountry();
  const input = useRef<TextInput>(null);
  const hasEntryFilters = Boolean(params.q || params.category || params.origin || params.deals || params.sort);

  const [text, setText] = useState(params.q ?? '');
  const [submitted, setSubmitted] = useState(params.q ?? '');
  const [editing, setEditing] = useState(!hasEntryFilters);
  const [filters, setFilters] = useState<Filters>({
    ...EMPTY,
    origin: params.origin === 'GH' || params.origin === 'UK' ? params.origin : 'ALL',
    categoryId: params.category,
    flashDealsOnly: params.deals === '1',
    localOnly: params.local === '1',
    shipsToMe: params.ships === '1',
  });
  const [sort, setSort] = useState<ProductSort>(SORTS.some((s) => s.value === params.sort) ? (params.sort as ProductSort) : 'relevance');
  const [sheet, setSheet] = useState<'none' | 'filters' | 'sort'>('none');

  const layout = useSettingsStore((s) => s.listLayout);
  const setLayout = useSettingsStore((s) => s.setListLayout);
  const recent = useSettingsStore((s) => s.recentSearches);
  const addRecent = useSettingsStore((s) => s.addRecentSearch);
  const clearRecent = useSettingsStore((s) => s.clearRecentSearches);

  const debounced = useDebouncedValue(text, t.motion.debounce);
  const suggestions = useSuggestions(editing ? debounced : '');
  const popular = usePopularSearches();
  const categories = useCategories();

  const query: ProductFilters = useMemo(
    () => ({ q: submitted || undefined, ...filters, origin: filters.origin, brands: filters.brands.length ? filters.brands : undefined, sort }),
    [submitted, filters, sort],
  );
  const results = useProductSearch(query, !editing);
  const products = useMemo(() => results.data?.pages.flatMap((p) => p.items) ?? [], [results.data]);
  const total = results.data?.pages[0]?.total ?? 0;

  const submit = (term: string) => {
    const trimmed = term.trim();
    setText(trimmed);
    setSubmitted(trimmed);
    if (trimmed) addRecent(trimmed);
    setEditing(false);
    input.current?.blur();
  };

  const chips: { key: string; label: string; clear: () => void }[] = [];
  const patch = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }));
  if (filters.origin !== 'ALL') chips.push({ key: 'origin', label: `From ${COUNTRIES[filters.origin].shortName}`, clear: () => patch({ origin: 'ALL' }) });
  if (filters.categoryId) chips.push({ key: 'cat', label: categories.data?.find((c) => c.id === filters.categoryId)?.name ?? 'Category', clear: () => patch({ categoryId: undefined }) });
  if (filters.minPrice !== undefined) chips.push({ key: 'min', label: `From ${formatMoney(filters.minPrice, currency, { trimZeros: true })}`, clear: () => patch({ minPrice: undefined }) });
  if (filters.maxPrice !== undefined) chips.push({ key: 'max', label: `Up to ${formatMoney(filters.maxPrice, currency, { trimZeros: true })}`, clear: () => patch({ maxPrice: undefined }) });
  filters.brands.forEach((b) => chips.push({ key: `b-${b}`, label: b, clear: () => patch({ brands: filters.brands.filter((x) => x !== b) }) }));
  if (filters.minRating) chips.push({ key: 'rating', label: `${filters.minRating}+ stars`, clear: () => patch({ minRating: undefined }) });
  if (filters.discountedOnly) chips.push({ key: 'sale', label: 'On sale', clear: () => patch({ discountedOnly: false }) });
  if (filters.flashDealsOnly) chips.push({ key: 'deals', label: 'Flash deals', clear: () => patch({ flashDealsOnly: false }) });
  if (filters.inStockOnly) chips.push({ key: 'stock', label: 'In stock', clear: () => patch({ inStockOnly: false }) });
  if (filters.localOnly) chips.push({ key: 'local', label: 'Local only', clear: () => patch({ localOnly: false }) });
  if (filters.shipsToMe) chips.push({ key: 'ships', label: `Ships to ${COUNTRIES[delivery].shortName}`, clear: () => patch({ shipsToMe: false }) });

  const grid = layout === 'grid';
  const renderItem = useCallback(
    ({ item }: { item: Product }) => (
      <View style={{ paddingHorizontal: t.spacing.md / 2, paddingBottom: t.spacing.lg }}>
        <ProductCard product={item} layout={grid ? 'grid' : 'list'} />
      </View>
    ),
    [grid, t.spacing.md, t.spacing.lg],
  );

  const termRow = (term: string, icon: 'time-outline' | 'search' | 'trending-up') => (
    <Pressable key={`${icon}-${term}`} testID={`suggestion-${term}`} accessibilityRole="button" accessibilityLabel={`Search for ${term}`} onPress={() => submit(term)} style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: t.sizes.touch, paddingHorizontal: t.spacing.lg }}>
      <Icon name={icon} color="textMuted" />
      <Text flex={1} numberOfLines={1}>{term}</Text>
      <Icon name="arrow-up-outline" size="sm" color="textMuted" />
    </Pressable>
  );

  return (
    <View testID="search-screen" style={{ flex: 1, backgroundColor: t.colors.background, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: t.spacing.lg, paddingLeft: t.spacing.xs, minHeight: t.sizes.header }}>
        <IconButton icon="chevron-back" accessibilityLabel="Go back" onPress={() => goBack()} />
        <View style={{ flex: 1 }}>
          <Input
            ref={input}
            testID="search-input"
            icon="search"
            placeholder="Search products, brands, sellers"
            value={text}
            onChangeText={(v) => { setText(v); setEditing(true); }}
            onFocus={() => setEditing(true)}
            onSubmitEditing={() => submit(text)}
            returnKeyType="search"
            autoFocus={!hasEntryFilters}
            autoCorrect={false}
            autoCapitalize="none"
            right={text ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={t.spacing.md} onPress={() => { setText(''); setEditing(true); input.current?.focus(); }}><Icon name="close-circle" color="textMuted" /></Pressable> : undefined}
          />
        </View>
      </View>
      <OfflineBanner />

      {editing ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: t.spacing.md, gap: t.spacing.sm }} testID="search-suggestions">
          {debounced.trim().length >= 2 ? (
            <>
              {termRow(debounced.trim(), 'search')}
              {suggestions.isPending ? <ActivityIndicator color={t.colors.primary} style={{ margin: t.spacing.lg }} /> : null}
              {suggestions.isError ? <ErrorState compact error={suggestions.error} onRetry={() => suggestions.refetch()} /> : null}
              {(suggestions.data ?? []).filter((s) => s.toLowerCase() !== debounced.trim().toLowerCase()).map((s) => termRow(s, 'search'))}
            </>
          ) : (
            <>
              {recent.length ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.spacing.lg }}>
                    <Text variant="overline" color="textMuted" flex={1}>RECENT SEARCHES</Text>
                    <Button label="Clear" variant="ghost" size="sm" onPress={clearRecent} testID="clear-recent" />
                  </View>
                  {recent.map((r) => termRow(r, 'time-outline'))}
                </>
              ) : null}
              <Text variant="overline" color="textMuted" style={{ paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md }}>POPULAR RIGHT NOW</Text>
              {popular.isError ? <ErrorState compact error={popular.error} onRetry={() => popular.refetch()} /> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, paddingHorizontal: t.spacing.lg }}>
                {(popular.data ?? []).map((p) => <Chip key={p} label={p} icon="trending-up" onPress={() => submit(p)} testID={`popular-${p}`} />)}
              </View>
              {hasEntryFilters || submitted ? <Button label="Back to results" variant="ghost" onPress={() => setEditing(false)} style={{ alignSelf: 'center' }} /> : <Button label="Browse everything" variant="ghost" icon="grid-outline" onPress={() => submit('')} style={{ alignSelf: 'center' }} testID="browse-all" />}
            </>
          )}
        </ScrollView>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.spacing.lg, gap: t.spacing.sm, minHeight: t.sizes.touch }}>
            <Text variant="smallStrong" flex={1} testID="result-count" accessibilityLiveRegion="polite">
              {results.isPending ? 'Searching…' : `${total} result${total === 1 ? '' : 's'}`}
            </Text>
            <Chip testID="open-sort" icon="swap-vertical" label={SORTS.find((s) => s.value === sort)?.label ?? 'Sort'} onPress={() => setSheet('sort')} />
            <Chip testID="open-filters" icon="options-outline" label={chips.length ? `Filters (${chips.length})` : 'Filters'} onPress={() => setSheet('filters')} />
            <IconButton testID="toggle-layout" icon={grid ? 'list-outline' : 'grid-outline'} accessibilityLabel={grid ? 'Switch to list view' : 'Switch to grid view'} onPress={() => setLayout(grid ? 'list' : 'grid')} />
          </View>
          {chips.length ? (
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.sm, paddingVertical: t.spacing.sm }} testID="active-filters">
                {chips.map((c) => <Chip key={c.key} label={c.label} selected onRemove={c.clear} testID={`chip-${c.key}`} />)}
                <Chip label="Clear all" icon="trash-outline" onPress={() => setFilters(EMPTY)} testID="chip-clear-all" />
              </ScrollView>
            </View>
          ) : null}

          {results.isPending ? (
            <ProductGridSkeleton />
          ) : results.isError && !products.length ? (
            <ErrorState error={results.error} onRetry={() => results.refetch()} />
          ) : (
            <FlashList
              key={layout}
              testID="results-list"
              data={products}
              numColumns={grid ? 2 : 1}
              keyExtractor={(p) => p.id}
              renderItem={renderItem}
              onEndReached={() => { if (results.hasNextPage && !results.isFetchingNextPage) void results.fetchNextPage(); }}
              onEndReachedThreshold={0.6}
              refreshControl={<RefreshControl refreshing={results.isRefetching && !results.isFetchingNextPage} onRefresh={() => results.refetch()} tintColor={t.colors.primary} />}
              contentContainerStyle={{ paddingHorizontal: t.spacing.lg - t.spacing.md / 2, paddingTop: t.spacing.sm, paddingBottom: insets.bottom + t.spacing.xxl }}
              ListEmptyComponent={
                <EmptyState
                  testID="search-empty"
                  icon="search-outline"
                  title={submitted ? `No results for “${submitted}”` : 'Nothing matches these filters'}
                  message="Check the spelling, try a broader term or remove some filters."
                  actionLabel={chips.length ? 'Clear filters' : undefined}
                  onAction={() => setFilters(EMPTY)}
                  secondaryLabel="New search"
                  onSecondary={() => { setText(''); setEditing(true); input.current?.focus(); }}
                />
              }
              ListFooterComponent={
                results.isFetchingNextPage ? <ActivityIndicator color={t.colors.primary} style={{ margin: t.spacing.lg }} accessibilityLabel="Loading more products" />
                : results.isFetchNextPageError ? <ErrorState compact error={results.error} onRetry={() => results.fetchNextPage()} />
                : products.length && !results.hasNextPage ? <Text variant="caption" color="textMuted" align="center" style={{ padding: t.spacing.lg }}>You’ve reached the end</Text> : null
              }
            />
          )}
        </>
      )}

      {sheet === 'filters' ? <FilterSheet visible onClose={() => setSheet('none')} value={filters} onApply={setFilters} /> : null}
      <BottomSheet visible={sheet === 'sort'} onClose={() => setSheet('none')} title="Sort by" testID="sort-sheet">
        {SORTS.map((s) => (
          <OptionRow key={s.value} testID={`sort-${s.value}`} label={s.label} hint={s.hint} selected={sort === s.value} onPress={() => { setSort(s.value); setSheet('none'); }} />
        ))}
      </BottomSheet>
    </View>
  );
}
