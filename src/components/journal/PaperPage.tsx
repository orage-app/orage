import { createContext, ReactNode, RefObject, useContext, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { BottomSheetBackgroundProps } from '@gorhom/bottom-sheet';
import Svg, { Path } from 'react-native-svg';
import { colors, sizes } from '../../theme';

// The page itself, so the note box can start on one of its rules (NoteStep).
const PaperPageContext = createContext<RefObject<View | null> | null>(null);
export const usePaperPage = () => useContext(PaperPageContext);

// A ruled notebook page behind the journal. The lines stay put while the content scrolls.
export default function PaperPage({ children }: { children: ReactNode }) {
  const { height } = useWindowDimensions();
  const lineCount = Math.ceil(height / sizes.paperLineGap);
  const page = useRef<View>(null);

  return (
    <PaperPageContext.Provider value={page}>
      <View ref={page} style={styles.page}>
        <View style={[StyleSheet.absoluteFill, styles.passThrough]}>
          {Array.from({ length: lineCount }, (_, i) => (
            <View key={i} style={[styles.line, { top: (i + 1) * sizes.paperLineGap }]} />
          ))}
        </View>
        {children}
      </View>
    </PaperPageContext.Provider>
  );
}

// The note box's own rules (v1.0.0 A1): one on its top edge, where it covers the page's, then one
// every `gap`, slid up by how far the note has scrolled inside the box, so they follow its text.
export function NoteLines({ gap, scrolled }: { gap: number; scrolled: number }) {
  const { height } = useWindowDimensions();
  const shift = ((scrolled % gap) + gap) % gap;
  return (
    <View style={[StyleSheet.absoluteFill, styles.passThrough, styles.clip]}>
      <View style={[styles.line, { top: 0 }]} />
      {Array.from({ length: Math.ceil(height / gap) + 1 }, (_, i) => (
        <View key={i} style={[styles.line, { top: (i + 1) * gap - shift }]} />
      ))}
    </View>
  );
}

// The journal sheet's surface: paper whose straight top edge has U-shaped notches cut into it,
// like a page torn out of a spiral notebook. Used as the sheet background, so the edge moves
// with the sheet as it's dragged.
export function ScallopedPaper({ pointerEvents }: BottomSheetBackgroundProps) {
  const { width } = useWindowDimensions();
  const r = sizes.scallop;
  const side = sizes.scallopDepth - r; // straight part of the U above its round bottom
  const gap = sizes.scallopGap;
  const notches = Math.ceil(width / (r * 2 + gap)) + 1;
  // Along y = 0: half a tab, a notch down and back up, half a tab…
  const cut = Array.from(
    { length: notches },
    () => `h${gap / 2} v${side} a${r} ${r} 0 0 0 ${r * 2} 0 v${-side} h${gap / 2}`
  ).join(' ');
  const height = sizes.scallopDepth + sizes.hairline;

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents }]}>
      <Svg width={width} height={height} style={styles.edge}>
        <Path d={`M0 0 ${cut} V${height} H0 Z`} fill={colors.paper} />
        <Path d={`M0 0 ${cut}`} fill="none" stroke={colors.paperLine} strokeWidth={sizes.hairline} />
      </Svg>
      <View style={styles.paperBody} />
    </View>
  );
}

const styles = StyleSheet.create({
  passThrough: { pointerEvents: 'none' },
  clip: { overflow: 'hidden' },
  page: { flex: 1, backgroundColor: colors.paper },
  line: { position: 'absolute', left: 0, right: 0, height: sizes.hairline, backgroundColor: colors.paperLine },
  edge: { position: 'absolute', top: 0, left: 0 },
  paperBody: { position: 'absolute', left: 0, right: 0, bottom: 0, top: sizes.scallopDepth, backgroundColor: colors.paper },
});
