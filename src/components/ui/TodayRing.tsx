import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, sizes } from '../../theme';

// Today's mark in both calendars: a circle drawn by hand around the day, like a pen on a paper
// calendar. One fixed loop (never a random wobble, or it would change on every month switch),
// slightly uneven, its end running past its start a little above it. It stretches to its box
// (the Forecast calendar's cells aren't quite square); the stroke keeps its width.
export const TODAY_RING_PATH =
  'M 66 9 C 40 1, 8 14, 5 46 C 3 76, 26 96, 52 95 C 78 94, 97 74, 95 47 C 93 22, 72 4, 36 3';

function TodayRing() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
      <Path
        d={TODAY_RING_PATH}
        fill="none"
        stroke={colors.handAccent}
        strokeWidth={sizes.sketchStroke}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}

export default memo(TodayRing);
