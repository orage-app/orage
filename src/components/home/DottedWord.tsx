import { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { colors, spacing } from '../../theme';

interface DottedWordProps {
  word: string;
  textStyle: StyleProp<TextStyle>;
  onPress: () => void;
  accessibilityHint: string;
}

const DOT_GAP = 4;
const LINE_HEIGHT = 3;

// A word with a dotted underline that opens a small sheet explaining it: the season's name on Home
// (tester T5) and "storm" in onboarding (testers T11, T12). The underline is drawn, because Android
// ignores textDecorationStyle (always a solid line).
export default function DottedWord({ word, textStyle, onPress, accessibilityHint }: DottedWordProps) {
  const [width, setWidth] = useState(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={word}
      accessibilityHint={accessibilityHint}
      hitSlop={spacing.md}
      onPress={onPress}
    >
      <Text style={textStyle} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {word}
      </Text>
      {width > 0 && (
        <Svg width={width} height={LINE_HEIGHT} style={styles.dots}>
          <Line
            x1={1}
            x2={width - 1}
            y1={LINE_HEIGHT / 2}
            y2={LINE_HEIGHT / 2}
            stroke={colors.textSecondary}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeDasharray={`0 ${DOT_GAP}`}
          />
        </Svg>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dots: { marginTop: -1 },
});
