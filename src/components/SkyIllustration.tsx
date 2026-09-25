import { Image, useWindowDimensions } from 'react-native';
import { toISODate } from '../domain/dateMath';
import { getIllustrationForDate } from '../illustrations';

interface SkyIllustrationProps {
  referenceDay: number;
}

export default function SkyIllustration({ referenceDay }: SkyIllustrationProps) {
  const { width } = useWindowDimensions();
  const source = getIllustrationForDate(toISODate(new Date()), referenceDay);

  return <Image style={{ width, height: width }} source={source} resizeMode="cover" />;
}
