import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { IconButton, PressableScale, ProductImage, Icon, Text } from '@/components/ui';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme';

interface PhotoPickerProps {
  photos: string[];
  onChange: (photos: string[]) => void;
  max?: number;
  label?: string;
}

/** Picks photos from the device library (reviews and return requests). */
export function PhotoPicker({ photos, onChange, max = 3, label = 'Photos' }: PhotoPickerProps) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: true, selectionLimit: max - photos.length });
      if (!result.canceled) onChange([...photos, ...result.assets.map((a) => a.uri)].slice(0, max));
    } catch {
      toast.error('We couldn’t open your photo library. Check the app’s photo permission and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: t.spacing.sm }}>
      <Text variant="smallStrong" color="textMuted">{`${label} (optional, up to ${max})`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md }}>
        {photos.map((uri, i) => (
          <View key={uri + i}>
            <ProductImage uri={uri} requestWidth={t.sizes.thumb} width={t.sizes.thumb} height={t.sizes.thumb} radius="md" accessibilityLabel={`Attached photo ${i + 1}`} />
            <View style={{ position: 'absolute', top: -t.spacing.md, right: -t.spacing.md }}>
              <IconButton icon="close-circle" color="danger" accessibilityLabel={`Remove photo ${i + 1}`} onPress={() => onChange(photos.filter((_, idx) => idx !== i))} />
            </View>
          </View>
        ))}
        {photos.length < max ? (
          <PressableScale
            testID="add-photo"
            haptic
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            onPress={pick}
            style={{ width: t.sizes.thumb, height: t.sizes.thumb, borderRadius: t.radius.md, borderWidth: t.sizes.hairline, borderStyle: 'dashed', borderColor: t.colors.borderStrong, alignItems: 'center', justifyContent: 'center', gap: t.spacing.xxs }}
          >
            <Icon name="camera-outline" color="textMuted" />
            <Text variant="caption" color="textMuted">Add</Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}
