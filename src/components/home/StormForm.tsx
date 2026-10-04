import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getEffectiveAverages } from '../../domain/cycleStats';
import { addDays, formatLongDate } from '../../domain/dateMath';
import { clampDate } from '../../domain/settings';
import {
  canAddStormOn,
  CycleLog,
  getEndBounds,
  getStartBounds,
  isInBounds,
  isLatestStart,
} from '../../domain/stormLog';
import { CycleRecord } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { colors, spacing, typography } from '../../theme';
import { Button, haptics } from '../ui';
import StormDayPicker from './StormDayPicker';

interface StormFormProps {
  index: number | null; // the storm to edit (oldest first, the current cycle's last), null for a new one
  todayISO: string;
  initialStart?: string; // a new storm's first pick, today by default
  onClose: () => void;
  onBack?: () => void; // shows "Back" instead of "Not now"
  endOnly?: boolean; // Home's Update: an existing storm's start and delete are left to Your cycles
}

// One screen for a storm: the day it started and the day it ended ("Not ended yet" for the latest
// one), then Save. Editing also offers "Delete this storm", except with endOnly (Home's Update logs,
// Your cycles changes). The pickers only offer days the storm rules allow (domain/stormLog), so a
// save is never refused.
export default function StormForm({ index, todayISO, initialStart, onClose, onBack, endOnly = false }: StormFormProps) {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const addStorm = useCycleStore((s) => s.addStorm);
  const editStorm = useCycleStore((s) => s.editStorm);
  const deleteStorm = useCycleStore((s) => s.deleteStorm);

  const log: CycleLog | null = currentCycle ? { currentCycle, history } : null;
  const storms = log ? [...history, log.currentCycle] : [];
  const editing: CycleRecord | undefined = index === null ? undefined : storms[index];
  const usualLength =
    settings && currentCycle ? getEffectiveAverages(history, currentCycle.periodStartDate, settings).periodLength : 1;

  // "Not ended yet" for the latest storm; "Not logged" keeps a past storm's missing end.
  const noneLabelFor = (startISO: string): string | undefined => {
    if (!log) return undefined;
    if (isLatestStart(log, index, startISO)) return 'Not ended yet';
    return editing && !editing.periodEndDate ? 'Not logged' : undefined;
  };
  // An end that fits a storm starting on startISO: kept if still possible, else the usual length.
  const fittingEnd = (startISO: string, current: string | undefined): string | undefined => {
    if (!log) return current;
    const bounds = getEndBounds(log, index, startISO, todayISO);
    if (current !== undefined) return clampDate(current, bounds);
    return noneLabelFor(startISO) ? undefined : clampDate(addDays(startISO, usualLength - 1), bounds);
  };

  const [start, setStart] = useState(() => editing?.periodStartDate ?? initialStart ?? todayISO);
  const [end, setEnd] = useState(() => (editing ? editing.periodEndDate : fittingEnd(initialStart ?? todayISO, undefined)));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  if (!log) return null;

  const done = (applied: boolean) => {
    if (applied) haptics.success();
    onClose();
  };

  if (confirmingDelete && index !== null) {
    return (
      <>
        <SheetHeading
          title="Delete this storm?"
          hint="Its days join the cycle before it, and your seasons and forecast are worked out again."
        />
        <Button label="Delete" variant="secondary" color={colors.caution} onPress={() => done(deleteStorm(index))} />
        <Button variant="link" label="Keep it" onPress={() => setConfirmingDelete(false)} />
      </>
    );
  }

  const startBounds = editing ? getStartBounds(log, index!, todayISO) : { max: todayISO };
  const allowsStart = editing ? undefined : (dateISO: string) => canAddStormOn(log, dateISO, todayISO);
  const endBounds = getEndBounds(log, index, start, todayISO);
  const noneLabel = noneLabelFor(start);
  const canSave =
    (allowsStart ? allowsStart(start) : isInBounds(start, startBounds)) &&
    (end === undefined ? !!noneLabel : isInBounds(end, endBounds));

  const pickStart = (dateISO: string | undefined) => {
    if (!dateISO) return;
    setStart(dateISO);
    setEnd((current) => fittingEnd(dateISO, current));
  };

  const save = () => {
    const storm: CycleRecord = end ? { periodStartDate: start, periodEndDate: end } : { periodStartDate: start };
    done(index === null ? addStorm(storm, todayISO) : editStorm(index, storm, todayISO));
  };

  const fixedStart = !!editing && endOnly;
  const hint = !editing
    ? 'Your seasons and forecast start over from the day it started.'
    : endOnly
      ? 'When it ends, pick the day. To move its start or delete it, go to Your cycles.'
      : 'Change its days, or delete it if it was logged by mistake.';
  return (
    <>
      <SheetHeading title={editing ? 'Your storm' : 'A new storm'} hint={hint} />
      <View style={styles.field}>
        <Text style={typography.label}>Started</Text>
        {fixedStart ? (
          <Text style={typography.bodyStrong}>{formatLongDate(start)}</Text>
        ) : (
          <StormDayPicker bounds={startBounds} allows={allowsStart} todayISO={todayISO} value={start} onChange={pickStart} />
        )}
      </View>
      <View style={styles.field}>
        <Text style={typography.label}>Ended</Text>
        <StormDayPicker
          key={start} // a new start resets the end's calendar
          bounds={endBounds}
          noneLabel={noneLabel}
          todayISO={todayISO}
          value={end}
          onChange={setEnd}
        />
      </View>
      <Button label="Save" disabled={!canSave} onPress={save} />
      {editing && !endOnly && storms.length > 1 && (
        <Button variant="link" label="Delete this storm" color={colors.caution} onPress={() => setConfirmingDelete(true)} />
      )}
      <Button variant="link" label={onBack ? 'Back' : 'Not now'} onPress={onBack ?? onClose} />
    </>
  );
}

export function SheetHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.heading}>
      <Text style={typography.cardTitle}>{title}</Text>
      {hint && <Text style={[typography.body, styles.hint]}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  hint: { color: colors.textSecondary },
  field: { gap: spacing.sm },
});
