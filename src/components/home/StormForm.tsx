import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getEffectiveAverages } from '../../domain/cycleStats';
import { addDays, formatMonthDay } from '../../domain/dateMath';
import { getStormSummary, StormSummary } from '../../domain/forecast';
import { clampDate, DateBounds } from '../../domain/settings';
import {
  addStorm,
  canAddStormOn,
  CycleLog,
  editStorm,
  getEndBounds,
  getStartBounds,
  isInBounds,
  isLatestStart,
} from '../../domain/stormLog';
import { CycleRecord } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import { Button, Chip, haptics, PressableScale } from '../ui';
import SheetHeading from './SheetHeading';
import StormCalendar from './StormCalendar';

interface StormFormProps {
  index: number | null; // the storm to edit (oldest first, the current cycle's last), null for a new one
  todayISO: string;
  onClose: () => void;
  onCancel?: () => void; // "Cancel" under Save (back where it came from); without it, "Not now" closes
  endOnly?: boolean; // Home's Update: an existing storm's start and delete are left to Your cycles
}

type Field = 'start' | 'end';

// The line under the calendar: the storm and its cycle, as they'd be once saved.
function summaryText(summary: StormSummary): string {
  if (summary.ongoing) return `Day ${summary.stormDays} of the storm`;
  const parts = [`${summary.endLogged ? '' : '~'}${summary.stormDays}-day storm`];
  if (summary.cycleLength) parts.push(`${summary.cycleLength}-day cycle`);
  if (summary.cycleDay) parts.push(`day ${summary.cycleDay} of the cycle`);
  if (summary.sunnyPeak) parts.push(`sunny peak ~${formatMonthDay(summary.sunnyPeak)}`);
  return parts.join(' · ');
}

// One screen for a storm: "Started" and "Ended" fields over a month calendar where the storm is
// a band (a tap sets the selected field; after a start, the end is selected), "Not ended yet" for
// the latest storm, a line about its cycle, then Save and "Cancel" (or "Not now"). Deleting is Your cycles' StormDetail; with
// endOnly (Home's Update) the start is fixed too. The calendar only offers days the storm rules
// allow (domain/stormLog), so a save is never refused.
export default function StormForm({ index, todayISO, onClose, onCancel, endOnly = false }: StormFormProps) {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const saveNew = useCycleStore((s) => s.addStorm);
  const saveEdit = useCycleStore((s) => s.editStorm);

  const log: CycleLog | null = currentCycle ? { currentCycle, history } : null;
  const storms = log ? [...history, log.currentCycle] : [];
  const editing: CycleRecord | undefined = index === null ? undefined : storms[index];
  const fixedStart = !!editing && endOnly;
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

  const [start, setStart] = useState(() => editing?.periodStartDate ?? todayISO);
  const [end, setEnd] = useState(() => (editing ? editing.periodEndDate : fittingEnd(todayISO, undefined)));
  const [field, setField] = useState<Field>(fixedStart ? 'end' : 'start');
  if (!log || !settings) return null;

  const done = (applied: boolean) => {
    if (applied) haptics.success();
    onClose();
  };

  const startBounds: DateBounds = editing ? getStartBounds(log, index!, todayISO) : { max: todayISO };
  const allowsStart = editing ? undefined : (dateISO: string) => canAddStormOn(log, dateISO, todayISO);
  const endBounds = getEndBounds(log, index, start, todayISO);
  const noneLabel = noneLabelFor(start);
  // Whether some start could offer "Not ended yet" / "Not logged": a new storm, the latest one, or
  // a past one never ended. A past storm with an end stays below the next storm, so never.
  const mayHaveNone = !editing || index === storms.length - 1 || !editing.periodEndDate;
  const startOk = allowsStart ? allowsStart(start) : isInBounds(start, startBounds);
  const endOk = end === undefined ? !!noneLabel : isInBounds(end, endBounds);

  const storm: CycleRecord = end ? { periodStartDate: start, periodEndDate: end } : { periodStartDate: start };
  const preview =
    startOk && endOk
      ? index === null
        ? addStorm(log, storm, todayISO)
        : editStorm(log, index, storm, todayISO)
      : null;
  const summary = preview?.ok ? getStormSummary(settings, preview.log, start, todayISO) : null;

  // Other storms' days, tinted on the calendar (a storm with no end shows its start day only).
  const others = storms.filter((_, i) => i !== index);
  const isOtherStormDay = (dateISO: string) =>
    others.some((s) => dateISO >= s.periodStartDate && dateISO <= (s.periodEndDate ?? s.periodStartDate));
  // Not ended yet: the band runs to today.
  const bandEnd = end ?? (noneLabel === 'Not ended yet' && start <= todayISO ? todayISO : start);

  const pick = (dateISO: string) => {
    if (field === 'end') {
      setEnd(dateISO);
      return;
    }
    setStart(dateISO);
    setEnd((current) => fittingEnd(dateISO, current));
    setField('end');
  };

  const save = () => {
    done(index === null ? saveNew(storm, todayISO) : saveEdit(index, storm, todayISO));
  };

  return (
    <>
      <SheetHeading
        title={!editing ? 'A new storm' : endOnly ? 'Your storm' : 'Change the dates'}
        hint={fixedStart ? 'To move its start or delete it, go to Your cycles.' : undefined}
      />
      <View style={styles.dates}>
        <View style={styles.fields}>
          <DateField
            label="Started"
            value={formatMonthDay(start)}
            active={field === 'start'}
            onPress={fixedStart ? undefined : () => setField('start')}
          />
          <DateField
            label="Ended"
            value={end ? formatMonthDay(end) : (noneLabel ?? '–')}
            active={field === 'end'}
            onPress={() => setField('end')}
          />
        </View>
        {/* Its row is kept while picks could bring the chip back, so the sheet doesn't jump. */}
        {mayHaveNone && (
          <View style={styles.noneRow}>
            {noneLabel && (
              <PressableScale
                onPress={() => setEnd(undefined)}
                accessibilityRole="button"
                accessibilityState={{ selected: end === undefined }}
              >
                <Chip label={noneLabel} selected={end === undefined} />
              </PressableScale>
            )}
          </View>
        )}
        <StormCalendar
          bounds={field === 'start' ? startBounds : endBounds}
          allows={field === 'start' ? allowsStart : undefined}
          todayISO={todayISO}
          band={{ start, end: bandEnd }}
          picked={end ? [start, end] : [start]}
          marked={isOtherStormDay}
          onChange={pick}
        />
      </View>
      {/* Always one line, so picks never change the sheet's height. */}
      <Text style={[typography.label, styles.summary]} numberOfLines={1} adjustsFontSizeToFit>
        {summary ? summaryText(summary) : ' '}
      </Text>
      <Button label="Save" disabled={!startOk || !endOk} onPress={save} />
      <Button variant="link" label={onCancel ? 'Cancel' : 'Not now'} onPress={onCancel ?? onClose} />
    </>
  );
}

interface DateFieldProps {
  label: string;
  value: string;
  active: boolean;
  onPress?: () => void; // none: shown, not changeable here
}

// "Started" / "Ended": the selected one is what a calendar tap sets.
export function DateField({ label, value, active, onPress }: DateFieldProps) {
  return (
    <PressableScale
      style={[styles.field, active && styles.fieldActive]}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityState={{ selected: active, disabled: !onPress }}
    >
      <Text style={typography.label}>{label}</Text>
      <Text style={typography.bodyStrong}>{value}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Fields, the "Not ended yet" row and the calendar, closer together than the sheet's sections.
  dates: { gap: spacing.sm },
  fields: { flexDirection: 'row', gap: spacing.md },
  field: {
    flex: 1,
    gap: spacing.xs / 2,
    paddingVertical: spacing.xs + spacing.xs / 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.field,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  fieldActive: { borderColor: colors.textPrimary },
  noneRow: { flexDirection: 'row', minHeight: sizes.chipHeight },
  summary: { textAlign: 'center' },
});
