import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { hiddenProps } from '../components/ui/a11y';

// A sheet route (Journal, Your cycles) is a transparent modal: the screen under it stays mounted
// and on screen, so TalkBack could wander onto it behind the sheet (TEST_FINDINGS E9). While a
// route covers this one, hide it from screen readers.
export default function HiddenWhenCovered({ children }: { children: ReactNode }) {
  const covered = !useIsFocused();
  return (
    <View style={styles.fill} {...hiddenProps(covered)}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
