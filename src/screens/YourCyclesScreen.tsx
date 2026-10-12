import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CurrentCycleRow, NO_PASSED_CYCLES, PassedCycleRow } from '../components/cycles/CycleRow';
import MissedLogCard from '../components/cycles/MissedLogCard';
import StormDetail from '../components/cycles/StormDetail';
import SheetHeading from '../components/home/SheetHeading';
import StormForm from '../components/home/StormForm';
import { Card, Divider, EmptyState, Reveal, Row, SheetHandle, SheetScreen } from '../components/ui';
import { getAnswerPrior } from '../domain/cycleStats';
import { getCurrentCycleSummary } from '../domain/forecast';
import { getMissedLogQuestion } from '../domain/missedLog';
import { useTodayISO } from '../hooks/useTodayISO';
import { usePassedCycles } from '../hooks/usePassedCycles';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { sizes, spacing, typography } from '../theme';

const LIST_SNAP_POINTS = ['55%', '94%'];

// What the sheet shows: the list, one storm (StormDetail), or the calendar to change its dates or
// add one (StormForm, index null).
type SheetView =
  | { kind: 'list' }
  | { kind: 'storm'; index: number }
  | { kind: 'dates'; index: number | null; startOn?: string }; // startOn: a new storm's first day

// Bottom sheet from Home's "Your cycles" card: every cycle, newest first. The one place a storm is
// changed: a row opens its storm (StormDetail, then "Change the dates" or delete it), and "Add a
// storm" (first, with a plus so it doesn't read as a cycle) logs a forgotten one. Each view fades in. The list opens at about half height; a storm's
// views fit their content. A row tapped on Home opens straight on its storm, with no list behind
// it (so no "Back"). A long cycle that may hide a missed storm is asked about first (MissedLogCard).
export default function YourCyclesScreen() {
  const insets = useSafeAreaInsets();
  const requested = useRoute<RouteProp<RootStackParamList, 'YourCycles'>>().params?.storm;
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const sheetRef = useRef<SheetHandle>(null);
  // Opened from a Home row: the storm page has no list behind it, so no "Back".
  const [fromHome] = useState(() => requested !== undefined && requested >= 0 && requested <= history.length);
  // Storms are addressed by index, oldest first, the current cycle's last.
  const [view, setView] = useState<SheetView>(() =>
    requested !== undefined && requested >= 0 && requested <= history.length
      ? { kind: 'storm', index: requested }
      : { kind: 'list' }
  );
  const todayISO = useTodayISO();
  const passed = usePassedCycles();
  const setSettings = useCycleStore((s) => s.setSettings);
  if (!settings || !currentCycle) return null;

  // A long past cycle that may hide a storm never logged (steady cycles only), until answered.
  const missedLog = getMissedLogQuestion(
    history.map((c) => c.periodStartDate),
    currentCycle.periodStartDate,
    getAnswerPrior(settings),
    settings.keptLongCycles ?? []
  );

  const toList = () => setView({ kind: 'list' });
  // Saving or deleting a storm closes the sheet, like Home's Update: Home shows the result.
  const closeSheet = () => sheetRef.current?.close();
  const viewKey = view.kind === 'list' ? 'list' : `${view.kind}-${view.index}`;

  let content;
  if (view.kind === 'storm') {
    content = (
      <StormDetail
        index={view.index}
        todayISO={todayISO}
        onBack={fromHome ? undefined : toList}
        onChangeDates={() => setView({ kind: 'dates', index: view.index })}
        onDeleted={closeSheet}
      />
    );
  } else if (view.kind === 'dates') {
    const { index, startOn } = view;
    // Cancel: back to the storm, or to the list for a new one.
    const back = index === null ? toList : () => setView({ kind: 'storm', index });
    content = (
      <StormForm index={index} todayISO={todayISO} onClose={closeSheet} onCancel={back} initialStart={startOn} />
    );
  } else {
    content = (
      <>
        <SheetHeading title="Your cycles" />
        {missedLog && (
          <MissedLogCard
            question={missedLog}
            onAdd={() => setView({ kind: 'dates', index: null, startOn: missedLog.likelyDay })}
            onKeep={() => setSettings({ ...settings, keptLongCycles: [...(settings.keptLongCycles ?? []), missedLog.cycleStart] })}
          />
        )}
        <Card>
          <Row
            icon="plus"
            label="Add a storm"
            note="One you forgot to log."
            onPress={() => setView({ kind: 'dates', index: null })}
          />
        </Card>
        <Card>
          <CurrentCycleRow
            cycle={getCurrentCycleSummary(currentCycle, todayISO)}
            onPress={() => setView({ kind: 'storm', index: history.length })}
          />
          {passed.map((cycle, i) => (
            <View key={cycle.startDate}>
              <Divider inset={false} />
              <PassedCycleRow cycle={cycle} onPress={() => setView({ kind: 'storm', index: passed.length - 1 - i })} />
            </View>
          ))}
        </Card>
        {passed.length === 0 && <EmptyState text={NO_PASSED_CYCLES} />}
        {passed.length > 0 && (
          <Text style={[typography.label, styles.note]}>
            Tap a storm to change its days. Sunny peak dates are estimated from each cycle's length.
          </Text>
        )}
      </>
    );
  }

  return (
    <SheetScreen ref={sheetRef} snapPoints={view.kind === 'list' ? LIST_SNAP_POINTS : undefined}>
      <BottomSheetScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}
      >
        <Reveal key={viewKey} index={0} style={styles.view}>
          {content}
        </Reveal>
      </BottomSheetScrollView>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm },
  view: { gap: spacing.md },
  note: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
