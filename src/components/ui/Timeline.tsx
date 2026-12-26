import { View } from 'react-native';

import { useTheme } from '@/theme';
import type { IconName } from '@/types';

import { Icon } from './Icon';
import { Text } from './Text';

export interface TimelineStep {
  key: string;
  label: string;
  description?: string;
  time?: string;
  state: 'done' | 'current' | 'upcoming';
  icon?: IconName;
}

/** Vertical status timeline. State is conveyed with icon + text ("Done" / "Now" / "Next"), not colour alone. */
export function Timeline({ steps }: { steps: TimelineStep[] }) {
  const t = useTheme();
  return (
    <View accessibilityRole="list">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const active = step.state !== 'upcoming';
        const stateText = step.state === 'done' ? 'Done' : step.state === 'current' ? 'Current step' : 'Upcoming';
        return (
          <View
            key={step.key}
            accessible
            accessibilityLabel={`${step.label}. ${stateText}${step.time ? `, ${step.time}` : ''}`}
            style={{ flexDirection: 'row', gap: t.spacing.md }}
          >
            <View style={{ alignItems: 'center', width: t.sizes.iconLg }}>
              <View
                style={{
                  width: t.sizes.iconLg,
                  height: t.sizes.iconLg,
                  borderRadius: t.radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: step.state === 'current' ? t.colors.primary : step.state === 'done' ? t.colors.secondarySoft : t.colors.surfaceAlt,
                  borderWidth: t.sizes.hairline,
                  borderColor: active ? t.colors.transparent : t.colors.border,
                }}
              >
                <Icon
                  name={step.state === 'done' ? 'checkmark' : (step.icon ?? 'ellipse-outline')}
                  size="xs"
                  color={step.state === 'current' ? 'textOnPrimary' : step.state === 'done' ? 'secondary' : 'textMuted'}
                />
              </View>
              {!last ? (
                <View style={{ flex: 1, width: t.sizes.hairline * 2, minHeight: t.spacing.xl, backgroundColor: step.state === 'done' ? t.colors.secondary : t.colors.border }} />
              ) : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : t.spacing.lg, gap: t.spacing.xxs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm }}>
                <Text variant={step.state === 'current' ? 'bodyStrong' : 'body'} color={active ? 'text' : 'textMuted'} flex={1}>
                  {step.label}
                </Text>
                {step.time ? (
                  <Text variant="caption" color="textMuted">
                    {step.time}
                  </Text>
                ) : null}
              </View>
              {step.description && step.state === 'current' ? (
                <Text variant="small" color="textMuted">
                  {step.description}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
