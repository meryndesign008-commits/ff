import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ChatThread } from '@/components/ChatThread';
import { ProductCard } from '@/components/ProductCard';
import { Avatar, Badge, Button, EmptyState, ErrorState, Icon, ProductGridSkeleton, ProductImage, Rating, Row, Screen, Text } from '@/components/ui';
import { COUNTRIES } from '@/config/countries';
import { useFollowSeller, useSellerProfile, useSellerThread, useSendSellerMessage } from '@/hooks/useAccount';
import { useProductSearch } from '@/hooks/useCatalog';
import { useContentWidth } from '@/hooks/useLayout';
import { useIsAuthenticated } from '@/store/authStore';
import { useTheme } from '@/theme';
import type { Product } from '@/types';
import { formatCount } from '@/utils/format';

export function SellerScreen() {
  const t = useTheme();
  const width = useContentWidth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const authed = useIsAuthenticated();
  const profile = useSellerProfile(id);
  const follow = useFollowSeller(id);
  const listing = useProductSearch({ sellerId: id, sort: 'popularity' });
  const products = useMemo(() => listing.data?.pages.flatMap((p) => p.items) ?? [], [listing.data]);

  const renderItem = useCallback(
    ({ item }: { item: Product }) => (
      <View style={{ paddingHorizontal: t.spacing.md / 2, paddingBottom: t.spacing.lg }}>
        <ProductCard product={item} />
      </View>
    ),
    [t.spacing.md, t.spacing.lg],
  );

  if (profile.isPending) return <Screen title="Seller"><ProductGridSkeleton /></Screen>;
  if (profile.isError || !profile.data) return <Screen title="Seller"><ErrorState error={profile.error} onRetry={() => profile.refetch()} /></Screen>;

  const { seller, following, productCount } = profile.data;
  const requireAuth = (action: () => void) => () => {
    if (authed) action();
    else router.push({ pathname: '/login', params: { redirect: `/seller/${id}` } });
  };

  const header = (
    <View style={{ gap: t.spacing.lg, marginHorizontal: -(t.spacing.lg - t.spacing.md / 2), paddingBottom: t.spacing.lg }}>
      <ProductImage uri={seller.banner} requestWidth={width} height={t.sizes.sellerBanner} accessibilityLabel={`${seller.name} banner`} />
      <View style={{ paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
        <Row gap="md">
          <Avatar name={seller.name} size="lg" />
          <View style={{ flex: 1, gap: t.spacing.xxs }}>
            <Row gap="xs">
              <Text variant="h2" style={{ flexShrink: 1 }}>{seller.name}</Text>
              {seller.verified ? <Icon name="checkmark-circle" color="info" /> : null}
            </Row>
            <Text variant="small" color="textMuted">{`${COUNTRIES[seller.country].flag} ${seller.city}, ${COUNTRIES[seller.country].name}`}</Text>
            <Rating value={seller.rating} count={seller.reviewCount} />
          </View>
        </Row>
        <Row gap="sm" wrap>
          {seller.verified ? <Badge label="Verified seller" tone="info" icon="shield-checkmark-outline" /> : null}
          <Badge label={`${formatCount(seller.followers)} followers`} icon="people-outline" />
          <Badge label={`${productCount} products`} icon="pricetags-outline" />
          <Badge label={`Since ${seller.joinedYear}`} icon="calendar-outline" />
          <Badge label={seller.responseTime} icon="chatbubble-outline" />
        </Row>
        <Text color="textMuted">{seller.about}</Text>
        <Row gap="md">
          <Button
            testID="seller-follow"
            label={following ? 'Following' : 'Follow'}
            icon={following ? 'checkmark' : 'add'}
            variant={following ? 'secondary' : 'primary'}
            flex={1}
            accessibilityLabel={following ? `Unfollow ${seller.name}` : `Follow ${seller.name}`}
            onPress={requireAuth(() => follow.mutate(!following))}
          />
          <Button testID="seller-message" label="Message" icon="chatbubble-ellipses-outline" variant="outline" flex={1} onPress={requireAuth(() => router.push(`/seller/chat/${id}`))} />
        </Row>
        <Text variant="h2">{`Products from ${seller.name}`}</Text>
      </View>
    </View>
  );

  return (
    <Screen title={seller.name} testID="seller-screen">
      <FlashList
        data={products}
        numColumns={2}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        onEndReached={() => { if (listing.hasNextPage && !listing.isFetchingNextPage) void listing.fetchNextPage(); }}
        onEndReachedThreshold={0.6}
        contentContainerStyle={{ paddingHorizontal: t.spacing.lg - t.spacing.md / 2, paddingBottom: t.spacing.xxl }}
        ListEmptyComponent={
          listing.isPending ? <ProductGridSkeleton count={4} />
          : listing.isError ? <ErrorState compact error={listing.error} onRetry={() => listing.refetch()} />
          : <EmptyState icon="pricetags-outline" title="No products yet" message="This seller has nothing listed right now." />
        }
        ListFooterComponent={listing.isFetchingNextPage ? <ActivityIndicator color={t.colors.primary} style={{ margin: t.spacing.lg }} /> : null}
      />
    </Screen>
  );
}

export function SellerChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const authed = useIsAuthenticated();
  const profile = useSellerProfile(id);
  const thread = useSellerThread(id);
  const send = useSendSellerMessage(id);
  const name = profile.data?.seller.name ?? 'Seller';

  return (
    <Screen title={name} subtitle={profile.data?.seller.responseTime} keyboard testID="seller-chat">
      {!authed ? (
        <EmptyState icon="chatbubbles-outline" title="Sign in to message sellers" message="Your conversations are saved to your account." actionLabel="Sign in" onAction={() => router.push({ pathname: '/login', params: { redirect: `/seller/chat/${id}` } })} />
      ) : (
        <ChatThread
          messages={thread.data}
          loading={thread.isPending}
          error={thread.error}
          onRetry={() => thread.refetch()}
          onSend={(text) => send.mutate(text)}
          sending={send.isPending}
          placeholder={`Message ${name}`}
          quickReplies={['Is this in stock?', 'Do you ship to my country?', 'Can you gift wrap it?']}
        />
      )}
    </Screen>
  );
}
