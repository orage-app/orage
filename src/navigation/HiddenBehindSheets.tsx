import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { hiddenProps } from '../components/ui/a11y';
import { useOpenSheets } from '../components/ui/openSheets';

// While a small sheet (Update, Delete my data, restore, the journal offer) is up, the screens behind
// it stay drawn, and TalkBack could wander onto them (TEST_FINDINGS E20; E9 was the route sheets).
// The sheets themselves are drawn outside this view, so they stay readable.
export default function HiddenBehindSheets({ children }: { children: ReactNode }) {
  const covered = useOpenSheets((s) => s.count > 0);
  return (
    <View style={styles.fill} {...hiddenProps(covered)}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
