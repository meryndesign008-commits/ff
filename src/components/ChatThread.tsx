import { FlashList } from '@shopify/flash-list';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { ErrorState, IconButton, Input, ListSkeleton, Text } from '@/components/ui';
import { useContentWidth } from '@/hooks/useLayout';
import { useTheme } from '@/theme';
import type { ChatMessage } from '@/types';
import { formatDateTime } from '@/utils/format';

interface ChatThreadProps {
  messages?: ChatMessage[];
  loading: boolean;
  error?: unknown;
  onRetry: () => void;
  onSend: (text: string) => void;
  sending: boolean;
  placeholder: string;
  quickReplies?: string[];
}

const keyExtractor = (m: ChatMessage) => m.id;

/** Message list + composer shared by the seller thread and the support chat. */
export function ChatThread({ messages, loading, error, onRetry, onSend, sending, placeholder, quickReplies }: ChatThreadProps) {
  const t = useTheme();
  const width = useContentWidth();
  const [draft, setDraft] = useState('');

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    onSend(trimmed);
    setDraft('');
  };

  const renderItem = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const mine = item.from === 'me';
      return (
        <View style={{ paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.xs, alignItems: mine ? 'flex-end' : 'flex-start' }}>
          <View
            accessible
            accessibilityLabel={`${mine ? 'You' : 'They'} said: ${item.text}`}
            style={{
              maxWidth: width * t.sizes.chatBubbleMaxPct,
              paddingVertical: t.spacing.sm,
              paddingHorizontal: t.spacing.md,
              borderRadius: t.radius.lg,
              backgroundColor: mine ? t.colors.primary : t.colors.surface,
              borderWidth: mine ? 0 : t.sizes.hairline,
              borderColor: t.colors.border,
              gap: t.spacing.xxs,
            }}
          >
            <Text color={mine ? 'textOnPrimary' : 'text'}>{item.text}</Text>
            <Text variant="caption" color={mine ? 'textOnPrimary' : 'textMuted'} align="right">
              {formatDateTime(item.at)}
            </Text>
          </View>
        </View>
      );
    },
    [t, width],
  );

  if (loading && !messages) return <ListSkeleton rows={4} />;
  if (error && !messages) return <ErrorState error={error} onRetry={onRetry} />;

  return (
    <View style={{ flex: 1 }}>
      <FlashList
        testID="chat-list"
        data={messages ?? []}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        maintainVisibleContentPosition={{ autoscrollToBottomThreshold: 0.3, startRenderingFromBottom: true }}
        contentContainerStyle={{ paddingVertical: t.spacing.md }}
      />
      {quickReplies?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.sm }}>
          {quickReplies.map((q) => (
            <Text
              key={q}
              variant="smallStrong"
              color="primary"
              accessibilityRole="button"
              onPress={() => send(q)}
              style={{ paddingVertical: t.spacing.sm, paddingHorizontal: t.spacing.md, borderRadius: t.radius.pill, backgroundColor: t.colors.primarySoft, overflow: 'hidden' }}
            >
              {q}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.sm, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.sm, borderTopWidth: t.sizes.hairline, borderTopColor: t.colors.border }}>
        <View style={{ flex: 1 }}>
          <Input testID="chat-input" value={draft} onChangeText={setDraft} placeholder={placeholder} returnKeyType="send" onSubmitEditing={() => send(draft)} submitBehavior="submit" />
        </View>
        <IconButton testID="chat-send" icon="send" accessibilityLabel="Send message" color="textOnPrimary" bg="primary" disabled={!draft.trim() || sending} onPress={() => send(draft)} />
      </View>
    </View>
  );
}
