import { FlashList } from '@shopify/flash-list';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';

import { Button, EmptyState, ErrorState, Icon, ListSkeleton, Screen, Segmented, Text } from '@/components/ui';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '@/hooks/useOrders';
import { useIsAuthenticated } from '@/store/authStore';
import { useTheme, type ColorKey } from '@/theme';
import type { AppNotification, IconName, NotificationType } from '@/types';
import { timeAgo } from '@/utils/format';

type Tab = 'all' | NotificationType;

const META: Record<NotificationType, { icon: IconName; color: ColorKey; bg: ColorKey; label: string }> = {
  order: { icon: 'cube-outline', color: 'info', bg: 'infoSoft', label: 'Order update' },
  promo: { icon: 'pricetag-outline', color: 'accent', bg: 'accentSoft', label: 'Promotion' },
  price_drop: { icon: 'trending-down', color: 'success', bg: 'successSoft', label: 'Price drop' },
};

export default function NotificationsScreen() {
  const t = useTheme();
  const authed = useIsAuthenticated();
  const [tab, setTab] = useState<Tab>('all');
  const { data, isPending, isError, error, refetch, isRefetching } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const list = useMemo(() => (data ?? []).filter((n) => tab === 'all' || n.type === tab), [data, tab]);
  const unread = (data ?? []).filter((n) => !n.read).length;

  const open = useCallback(
    (n: AppNotification) => {
      if (!n.read) markRead.mutate(n.id);
      router.push(n.link as Href);
    },
    [markRead],
  );

  const renderItem = useCallback(
    ({ item }: { item: AppNotification }) => {
      const meta = META[item.type];
      return (
        <Pressable
          testID={`notification-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${item.read ? '' : 'Unread. '}${meta.label}. ${item.title}. ${item.body}. ${timeAgo(item.createdAt)}`}
          accessibilityHint="Opens the related screen"
          onPress={() => open(item)}
          style={{ flexDirection: 'row', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md, backgroundColor: item.read ? t.colors.transparent : t.colors.surface }}
        >
          <View style={{ width: t.sizes.avatar, height: t.sizes.avatar, borderRadius: t.radius.pill, backgroundColor: t.colors[meta.bg], alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={meta.icon} color={meta.color} />
          </View>
          <View style={{ flex: 1, gap: t.spacing.xxs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm }}>
              <Text variant={item.read ? 'body' : 'bodyStrong'} flex={1} numberOfLines={2}>{item.title}</Text>
              {!item.read ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
                  <View style={{ width: t.sizes.dot, height: t.sizes.dot, borderRadius: t.radius.pill, backgroundColor: t.colors.primary }} />
                  <Text variant="caption" color="primary">New</Text>
                </View>
              ) : null}
            </View>
            <Text variant="small" color="textMuted">{item.body}</Text>
            <Text variant="caption" color="textMuted">{`${meta.label} · ${timeAgo(item.createdAt)}`}</Text>
          </View>
        </Pressable>
      );
    },
    [open, t],
  );

  return (
    <Screen
      title="Notifications"
      subtitle={authed && data ? (unread ? `${unread} unread` : 'All caught up') : undefined}
      testID="notifications-screen"
      right={authed && unread > 0 ? <Button testID="mark-all-read" label="Mark all read" variant="ghost" size="sm" onPress={() => markAll.mutate()} /> : undefined}
    >
      {!authed ? (
        <EmptyState icon="notifications-outline" title="Sign in to see notifications" message="Order updates, price drops and offers will appear here." actionLabel="Sign in" onAction={() => router.push({ pathname: '/login', params: { redirect: '/notifications' } })} />
      ) : (
        <>
          <View style={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.sm }}>
            <Segmented<Tab>
              testID="notification-tabs"
              value={tab}
              onChange={setTab}
              options={[{ value: 'all', label: 'All' }, { value: 'order', label: 'Orders' }, { value: 'promo', label: 'Promos' }, { value: 'price_drop', label: 'Price drops' }]}
            />
          </View>
          {isPending ? (
            <ListSkeleton />
          ) : isError && !data ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : (
            <FlashList
              data={list}
              keyExtractor={(n) => n.id}
              renderItem={renderItem}
              ItemSeparatorComponent={() => <View style={{ height: t.sizes.hairline, backgroundColor: t.colors.border }} />}
              refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={t.colors.primary} />}
              contentContainerStyle={{ paddingBottom: t.spacing.xxl }}
              ListEmptyComponent={<EmptyState icon="notifications-off-outline" title="Nothing here yet" message="You can choose which notifications you receive in Settings." actionLabel="Notification settings" onAction={() => router.push('/account/settings')} />}
            />
          )}
        </>
      )}
    </Screen>
  );
}
