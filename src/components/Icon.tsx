import Svg, { Path } from 'react-native-svg';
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
export default function Icon({ name, size = sizes.iconMd, color = colors.icon }: IconProps) {
  const glyph = glyphs[name];
  return (
    <Svg width={size} height={size} viewBox={glyph.viewBox}>
      {glyph.paths.map((d, i) => (
        <Path key={i} d={d} fill={color} />
      ))}
    </Svg>
  );
}
