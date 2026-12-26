import type { Ref } from 'react';
import { View, type FlexAlignType, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme, type ColorKey, type ElevationKey, type RadiusKey, type SpaceKey } from '@/theme';

export interface BoxProps extends ViewProps {
  ref?: Ref<View>;
  p?: SpaceKey;
  px?: SpaceKey;
  py?: SpaceKey;
  pt?: SpaceKey;
  pb?: SpaceKey;
  pl?: SpaceKey;
  pr?: SpaceKey;
  m?: SpaceKey;
  mx?: SpaceKey;
  my?: SpaceKey;
  mt?: SpaceKey;
  mb?: SpaceKey;
  ml?: SpaceKey;
  mr?: SpaceKey;
  gap?: SpaceKey;
  row?: boolean;
  wrap?: boolean;
  flex?: number;
  align?: FlexAlignType;
  justify?: ViewStyle['justifyContent'];
  bg?: ColorKey;
  radius?: RadiusKey;
  border?: boolean | ColorKey;
  elevation?: ElevationKey;
  hidden?: boolean;
}

/** Layout primitive: every spacing, colour and radius comes from a token key. */
export function Box({
  p, px, py, pt, pb, pl, pr, m, mx, my, mt, mb, ml, mr, gap,
  row, wrap, flex, align, justify, bg, radius, border, elevation, hidden, style, ...rest
}: BoxProps) {
  const t = useTheme();
  const s = (k?: SpaceKey) => (k === undefined ? undefined : t.spacing[k]);
  const base: ViewStyle = {
    padding: s(p),
    paddingHorizontal: s(px),
    paddingVertical: s(py),
    paddingTop: s(pt),
    paddingBottom: s(pb),
    paddingLeft: s(pl),
    paddingRight: s(pr),
    margin: s(m),
    marginHorizontal: s(mx),
    marginVertical: s(my),
    marginTop: s(mt),
    marginBottom: s(mb),
    marginLeft: s(ml),
    marginRight: s(mr),
    gap: s(gap),
    flexDirection: row ? 'row' : undefined,
    flexWrap: wrap ? 'wrap' : undefined,
    flex,
    alignItems: align,
    justifyContent: justify,
    backgroundColor: bg ? t.colors[bg] : undefined,
    borderRadius: radius ? t.radius[radius] : undefined,
    borderWidth: border ? t.sizes.hairline : undefined,
    borderColor: border ? t.colors[border === true ? 'border' : border] : undefined,
    boxShadow: elevation && elevation !== 'none' ? t.elevation[elevation] : undefined,
    overflow: hidden ? 'hidden' : undefined,
  };
  return <View style={[base, style]} {...rest} />;
}

export function Row(props: BoxProps) {
  return <Box row align="center" {...props} />;
}

export function Divider({ my }: { my?: SpaceKey }) {
  const t = useTheme();
  return <View style={{ height: t.sizes.hairline, backgroundColor: t.colors.border, marginVertical: my ? t.spacing[my] : 0 }} />;
}

export function Card(props: BoxProps) {
  return <Box bg="surface" radius="lg" border p="lg" {...props} />;
}
