import { View } from 'react-native';
import { radii, sizes } from '../../theme';
import Icon, { IconName } from '../Icon';

// 40pt tinted square behind the Eat / Move / Plan icons.
export default function IconTile({ icon, background, color }: { icon: IconName; background: string; color: string }) {
  return (
    <View
      style={{
        width: sizes.iconTile,
        height: sizes.iconTile,
        borderRadius: radii.sketch,
        backgroundColor: background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={sizes.iconLg} color={color} />
    </View>
  );
}
