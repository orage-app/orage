import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CurrentCycleRow, NO_PASSED_CYCLES, PassedCycleRow } from '../components/cycles/CycleRow';
import StormForm from '../components/home/StormForm';
import { Card, Divider, EmptyState, Row, SheetScreen } from '../components/ui';
import { getTodayISO } from '../domain/dateMath';
import { getCurrentCycleSummary, getPassedCycles } from '../domain/forecast';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { sizes, spacing, typography } from '../theme';

const LIST_SNAP_POINTS = ['55%', '94%'];
const FORM_SNAP_POINTS = ['94%'];

// Bottom sheet from Home's "Your cycles" card: every cycle, newest first. The one place a storm is
// changed: a row opens its storm (StormForm: its days, or delete it), and "Add a storm" logs a
// forgotten one. Opens at about half height, or straight on a storm tapped on Home.
export default function YourCyclesScreen() {
  const insets = useSafeAreaInsets();
  const requested = useRoute<RouteProp<RootStackParamList, 'YourCycles'>>().params?.storm;
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  // A storm's index (oldest first, the current cycle's last), 'new' for "Add a storm", or the list.
  const [editing, setEditing] = useState<number | 'new' | null>(() =>
    requested !== undefined && requested >= 0 && requested <= history.length ? requested : null
  );
  if (!settings || !currentCycle) return null;

  const todayISO = getTodayISO();
  const passed = getPassedCycles(settings, currentCycle, history);
  const backToList = () => setEditing(null);

  return (
    <SheetScreen snapPoints={editing === null ? LIST_SNAP_POINTS : FORM_SNAP_POINTS}>
      <BottomSheetScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        {editing !== null ? (
          <StormForm
            key={String(editing)}
            index={editing === 'new' ? null : editing}
            todayISO={todayISO}
            onClose={backToList}
            onBack={backToList}
          />
        ) : (
          <>
            <Text style={[typography.label, styles.title]} accessibilityRole="header">
              Your cycles
            </Text>
            <Card>
              <CurrentCycleRow
                cycle={getCurrentCycleSummary(currentCycle, todayISO)}
                onPress={() => setEditing(history.length)}
              />
              {passed.map((cycle, i) => (
                <View key={cycle.startDate}>
                  <Divider inset={false} />
                  <PassedCycleRow cycle={cycle} onPress={() => setEditing(passed.length - 1 - i)} />
                </View>
              ))}
            </Card>
            <Card>
              <Row
                icon="cloud-lightning"
                label="Add a storm"
                note="One you forgot to log."
                onPress={() => setEditing('new')}
              />
            </Card>
            {passed.length === 0 && <EmptyState text={NO_PASSED_CYCLES} />}
            {passed.length > 0 && (
              <Text style={[typography.label, styles.note]}>
                Tap a storm to change its days. Sunny peak dates are estimated from each cycle's length.
              </Text>
            )}
          </>
        )}
      </BottomSheetScrollView>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm },
  title: { fontSize: typography.body.fontSize },
  note: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
