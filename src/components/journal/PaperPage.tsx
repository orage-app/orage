import { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors, sizes } from '../../theme';

// A ruled notebook page behind the journal. The lines stay put while the content scrolls.
export default function PaperPage({ children }: { children: ReactNode }) {
  const { height } = useWindowDimensions();
  const lineCount = Math.ceil(height / sizes.paperLineGap);

  return (
    <View style={styles.page}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: lineCount }, (_, i) => (
          <View key={i} style={[styles.line, { top: (i + 1) * sizes.paperLineGap }]} />
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  line: { position: 'absolute', left: 0, right: 0, height: sizes.hairline, backgroundColor: colors.paperLine },
});
