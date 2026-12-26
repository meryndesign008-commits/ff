import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme, type ColorKey, type TypeKey } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypeKey;
  color?: ColorKey;
  align?: TextStyle['textAlign'];
  strike?: boolean;
  flex?: number;
}

const MAX_FONT_SCALE = 1.35;

/** Themed text. Honours the OS dynamic type setting up to a layout-safe multiplier. */
export function Text({ variant = 'body', color = 'text', align, strike, flex, style, ...rest }: TextProps) {
  const t = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[
        t.typography[variant],
        { color: t.colors[color], textAlign: align, flex, textDecorationLine: strike ? 'line-through' : undefined },
        style,
      ]}
      {...rest}
    />
  );
}
