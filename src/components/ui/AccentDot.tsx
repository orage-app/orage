import { View } from 'react-native';
import { colors, radii, sizes } from '../../theme';

// The one saturated touch in the UI: a small sun-orange dot marking "today".
export default function AccentDot({ size = sizes.accentDot }: { size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: radii.pill, backgroundColor: colors.accent }} />;
}
