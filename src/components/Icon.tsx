import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { colors, sizes } from '../theme';
import { glyphs, IconName } from './icons/glyphs.generated';

export type { IconName };

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

// The hand-drawn Orage icon set (assets/icons, mapped in icons/manifest.json).
// Every glyph sits on the same square canvas, so any size lines up with the others.
// One <Path> per glyph and memoized: the Forecast list draws many of them at once.
function Icon({ name, size = sizes.iconMd, color = colors.icon }: IconProps) {
  const glyph = glyphs[name];
  const path = <Path d={glyph.d} fill={color} />;
  if (!glyph.rotate) {
    return (
      <Svg width={size} height={size} viewBox={glyph.viewBox}>
        {path}
      </Svg>
    );
  }
  // A turned glyph (e.g. "plus", the cross at 45°) turns around the canvas centre.
  const [x, y, side] = glyph.viewBox.split(' ').map(Number);
  return (
    <Svg width={size} height={size} viewBox={glyph.viewBox}>
      <G transform={`rotate(${glyph.rotate} ${x + side / 2} ${y + side / 2})`}>{path}</G>
    </Svg>
  );
}

export default memo(Icon);
