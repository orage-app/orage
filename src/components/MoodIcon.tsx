import { getMoodIcon } from '../content/moodIcons';
import { colors, sizes } from '../theme';
import Icon, { IconName } from './Icon';

interface MoodIconProps {
  id: string;
}

// The single place mood icons are drawn: each mood id has a `mood-${id}` hand-drawn icon.
export default function MoodIcon({ id }: MoodIconProps) {
  if (!getMoodIcon(id)) return null;
  return <Icon name={`mood-${id}` as IconName} size={sizes.moodGlyph} color={colors.handInk} />;
}
