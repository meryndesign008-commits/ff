import { View } from 'react-native';

import { errorMessage, isOfflineError } from '@/services/api/errors';
import { useTheme } from '@/theme';
import type { IconName } from '@/types';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  testID?: string;
}

export function EmptyState({ icon, title, message, actionLabel, onAction, secondaryLabel, onSecondary, testID }: EmptyStateProps) {
  const t = useTheme();
  return (
    <View testID={testID} style={{ alignItems: 'center', justifyContent: 'center', padding: t.spacing.xxxl, gap: t.spacing.md, flexGrow: 1 }}>
      <View
        style={{ width: t.sizes.thumbLg, height: t.sizes.thumbLg, borderRadius: t.radius.pill, backgroundColor: t.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={icon} size="xl" color="textMuted" />
      </View>
      <Text variant="h3" align="center">
        {title}
      </Text>
      {message ? (
        <Text color="textMuted" align="center">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={{ alignSelf: 'center', marginTop: t.spacing.sm }} /> : null}
      {secondaryLabel && onSecondary ? <Button label={secondaryLabel} variant="ghost" onPress={onSecondary} style={{ alignSelf: 'center' }} /> : null}
    </View>
  );
}

interface ErrorStateProps {
  error?: unknown;
  onRetry?: () => void;
  compact?: boolean;
}

/** Error + retry. Automatically switches to the offline variant when the request failed for lack of a connection. */
export function ErrorState({ error, onRetry, compact }: ErrorStateProps) {
  const t = useTheme();
  const offline = isOfflineError(error);
  return (
    <View
      testID={offline ? 'offline-state' : 'error-state'}
      accessibilityRole="alert"
      style={{ alignItems: 'center', justifyContent: 'center', padding: compact ? t.spacing.lg : t.spacing.xxxl, gap: t.spacing.md, flexGrow: compact ? 0 : 1 }}
    >
      <Icon name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size="xl" color={offline ? 'textMuted' : 'danger'} />
      <Text variant="h3" align="center">
        {offline ? 'You’re offline' : 'We couldn’t load this'}
      </Text>
      <Text color="textMuted" align="center">
        {offline ? 'Check your connection and try again. Anything already loaded is still available.' : errorMessage(error)}
      </Text>
      {onRetry ? <Button label="Try again" icon="refresh" variant="outline" onPress={onRetry} style={{ alignSelf: 'center' }} testID="retry-button" /> : null}
    </View>
  );
}
