import type { ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { useTheme, type ColorKey } from '@/theme';
import type { IconName } from '@/types';
import { haptics } from '@/utils/haptics';
import { initials } from '@/utils/format';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

interface ListRowProps {
  icon?: IconName;
  iconColor?: ColorKey;
  title: string;
  subtitle?: string;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  testID?: string;
  chevron?: boolean;
}

export function ListRow({ icon, iconColor, title, subtitle, value, right, onPress, destructive, testID, chevron = true }: ListRowProps) {
  const t = useTheme();
  const color: ColorKey = destructive ? 'danger' : 'text';
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}${value ? `, ${value}` : ''}${subtitle ? `, ${subtitle}` : ''}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md,
        minHeight: t.sizes.buttonLg,
        paddingVertical: t.spacing.sm,
        paddingHorizontal: t.spacing.lg,
        opacity: pressed ? t.opacity.pressed : 1,
      })}
    >
      {icon ? (
        <View style={{ width: t.sizes.avatarSm, height: t.sizes.avatarSm, borderRadius: t.radius.sm, backgroundColor: t.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size="md" color={iconColor ?? color} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        <Text variant="bodyStrong" color={color}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="small" color="textMuted" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right}
      {onPress && chevron && !right ? <Icon name="chevron-forward" size="sm" color="textMuted" /> : null}
    </Pressable>
  );
}

interface SwitchRowProps {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  icon?: IconName;
  testID?: string;
}

export function SwitchRow({ title, subtitle, value, onChange, icon, testID }: SwitchRowProps) {
  const t = useTheme();
  return (
    <ListRow
      icon={icon}
      title={title}
      subtitle={subtitle}
      right={
        <Switch
          testID={testID}
          value={value}
          onValueChange={(v) => {
            haptics.select();
            onChange(v);
          }}
          accessibilityLabel={title}
          trackColor={{ true: t.colors.primary, false: t.colors.borderStrong }}
          thumbColor={t.colors.white}
        />
      }
    />
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction, right }: SectionHeaderProps) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: t.spacing.lg, gap: t.spacing.md }}>
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        <Text variant="h2" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel}: ${title}`}
          hitSlop={t.spacing.md}
          style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xxs, minHeight: t.sizes.avatarSm }}
        >
          <Text variant="smallStrong" color="primary">
            {actionLabel}
          </Text>
          <Icon name="chevron-forward" size="xs" color="primary" />
        </Pressable>
      ) : null}
    </View>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string; leading?: string }[];
  onChange: (value: T) => void;
  testID?: string;
}

export function Segmented<T extends string>({ value, options, onChange, testID }: SegmentedProps<T>) {
  const t = useTheme();
  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.pill, padding: t.spacing.xs }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableScale
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            haptic
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              flexDirection: 'row',
              gap: t.spacing.xs,
              minHeight: t.sizes.touch - t.spacing.xs * 2,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: t.spacing.sm,
              borderRadius: t.radius.pill,
              backgroundColor: selected ? t.colors.surface : t.colors.transparent,
              boxShadow: selected ? t.elevation.sm : undefined,
            }}
          >
            {o.leading ? <Text variant="small">{o.leading}</Text> : null}
            <Text variant={selected ? 'smallStrong' : 'small'} color={selected ? 'text' : 'textMuted'} numberOfLines={1}>
              {o.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function Avatar({ name, uri, size = 'md' }: { name: string; uri?: string; size?: 'sm' | 'md' | 'lg' }) {
  const t = useTheme();
  const px = { sm: t.sizes.avatarSm, md: t.sizes.avatar, lg: t.sizes.avatarLg }[size];
  if (uri) return <ProductImage uri={uri} requestWidth={px} width={px} height={px} radius="pill" fallbackIcon="person-outline" />;
  return (
    <View style={{ width: px, height: px, borderRadius: t.radius.pill, backgroundColor: t.colors.secondarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant={size === 'lg' ? 'h2' : 'smallStrong'} color="secondary">
        {initials(name)}
      </Text>
    </View>
  );
}

/** Inline notice box (info / warning / danger / success). */
export function Notice({ tone, icon, title, message, children }: { tone: 'info' | 'warning' | 'danger' | 'success'; icon: IconName; title?: string; message?: string; children?: ReactNode }) {
  const t = useTheme();
  const bg: ColorKey = `${tone}Soft`;
  return (
    <View accessibilityRole={tone === 'danger' || tone === 'warning' ? 'alert' : undefined} style={{ flexDirection: 'row', gap: t.spacing.md, padding: t.spacing.md, borderRadius: t.radius.md, backgroundColor: t.colors[bg] }}>
      <Icon name={icon} color={tone} />
      <View style={{ flex: 1, gap: t.spacing.xxs }}>
        {title ? (
          <Text variant="smallStrong" color={tone}>
            {title}
          </Text>
        ) : null}
        {message ? (
          <Text variant="small" color={tone}>
            {message}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}
