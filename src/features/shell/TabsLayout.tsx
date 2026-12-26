import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCartCount } from '@/hooks/useCart';
import { useOrders } from '@/hooks/useOrders';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { IconName } from '@/types';
import { orderGroup } from '@/utils/orderStatus';

const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused, size }: { color: string; focused: boolean; size: number }) {
    return <Ionicons name={focused ? filled : outline} size={size} color={color} />;
  };

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const hasOnboarded = useSettingsStore((s) => s.hasOnboarded);
  const cartCount = useCartCount();
  const { data: orders } = useOrders();
  const activeOrders = (orders ?? []).filter((o) => orderGroup(o) === 'active').length;

  if (!hasOnboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarLabelStyle: { ...t.typography.caption },
        tabBarStyle: {
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
          height: t.sizes.tabBar + insets.bottom,
          paddingBottom: insets.bottom + t.spacing.xs,
          paddingTop: t.spacing.xs,
        },
        tabBarBadgeStyle: { backgroundColor: t.colors.primary, color: t.colors.textOnPrimary, ...t.typography.overline, letterSpacing: 0 },
        sceneStyle: { backgroundColor: t.colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home'), tabBarButtonTestID: 'tab-home' }} />
      <Tabs.Screen name="categories" options={{ title: 'Categories', tabBarIcon: icon('grid-outline', 'grid'), tabBarButtonTestID: 'tab-categories' }} />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          tabBarIcon: icon('bag-outline', 'bag'),
          tabBarBadge: cartCount > 0 ? (cartCount > 99 ? '99+' : cartCount) : undefined,
          tabBarAccessibilityLabel: `Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`,
          tabBarButtonTestID: 'tab-cart',
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{ title: 'Orders', tabBarIcon: icon('cube-outline', 'cube'), tabBarBadge: activeOrders > 0 ? activeOrders : undefined, tabBarButtonTestID: 'tab-orders' }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('person-outline', 'person'), tabBarButtonTestID: 'tab-account' }} />
    </Tabs>
  );
}
