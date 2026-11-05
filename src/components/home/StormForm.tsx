import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getEffectiveAverages } from '../../domain/cycleStats';
import { formatMonthDay } from '../../domain/dateMath';
import { getStormSummary, StormSummary } from '../../domain/forecast';
import { DateBounds } from '../../domain/settings';
import {
  addStorm,
  canAddStormOn,
  canSaveStorm,
  CycleLog,
  editStorm,
  getEndBounds,
  getFittingEnd,
  getNoEndLabel,
  getStartBounds,
} from '../../domain/stormLog';
import { CycleRecord } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { colors, radii, sizes, spacing, typography } from '../../theme';
import Icon from '../Icon';
import { Button, haptics, PressableScale } from '../ui';
import SheetHeading from './SheetHeading';
import StormCalendar from './StormCalendar';
import { t } from '../../i18n';

interface StormFormProps {
  index: number | null; // the storm to edit (oldest first, the current cycle's last), null for a new one
  todayISO: string;
  onClose: () => void;
  onCancel?: () => void; // "Cancel" under Save (back where it came from); without it, "Not now" closes
  endOnly?: boolean; // Home's Update: an existing storm's start and delete are left to Your cycles
  initialStart?: string; // a new storm: the day to start on (Your cycles' missed-log question), else today
}

type Field = 'start' | 'end';

// The line under the calendar: the storm and its cycle, as they'd be once saved.
function summaryText(summary: StormSummary): string {
  if (summary.ongoing) return t('stormForm.dayOfStorm', { day: summary.stormDays });
  const parts = [t('stormForm.stormLength', { count: summary.stormDays, approx: summary.endLogged ? '' : '~' })];
  if (summary.cycleLength) parts.push(t('cycles.cycleLength', { count: summary.cycleLength }));
  if (summary.cycleDay) parts.push(t('stormForm.dayOfCycle', { day: summary.cycleDay }));
  if (summary.sunnyPeak) parts.push(t('stormForm.sunnyPeak', { date: formatMonthDay(summary.sunnyPeak) }));
  return parts.join(' · ');
}

// One screen for a storm: "Started" and "Ended" fields over a month calendar where the storm is
// a band (a tap sets the selected field; after a start, the end is selected), an "×" in "Ended"
// that clears it to "Not ended yet" for the latest storm (TEST_FINDINGS P25), a line about its
// cycle, then Save and "Cancel" (or "Not now"). Deleting is Your cycles' StormDetail; with endOnly
// (Home's Update) the start is fixed too. The calendar only offers days the storm rules allow
// (domain/stormLog), so a save is never refused.
export default function StormForm({ index, todayISO, onClose, onCancel, endOnly = false, initialStart }: StormFormProps) {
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

  // An end that fits a storm starting on startISO: kept if still possible, else the usual length.
  const fittingEnd = (startISO: string, current: string | undefined): string | undefined =>
    log ? getFittingEnd(log, index, startISO, current, usualLength, todayISO) : current;

  const [start, setStart] = useState(() => editing?.periodStartDate ?? initialStart ?? todayISO);
  const [end, setEnd] = useState(() => (editing ? editing.periodEndDate : fittingEnd(initialStart ?? todayISO, undefined)));
  const [field, setField] = useState<Field>(fixedStart ? 'end' : 'start');
  if (!log || !settings) return null;

  const done = (applied: boolean) => {
    if (applied) haptics.success();
    onClose();
  };

  const startBounds: DateBounds = editing ? getStartBounds(log, index!, todayISO) : { max: todayISO };
  const allowsStart = editing ? undefined : (dateISO: string) => canAddStormOn(log, dateISO, todayISO);
  const endBounds = getEndBounds(log, index, start, todayISO);
  const noEnd = getNoEndLabel(log, index, start);
  const noneLabel = noEnd && t(noEnd === 'notEnded' ? 'stormForm.notEnded' : 'stormForm.notLogged');

  const storm: CycleRecord = end ? { periodStartDate: start, periodEndDate: end } : { periodStartDate: start };
  const canSave = canSaveStorm(log, index, start, end, todayISO);
  const preview = canSave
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
  const bandEnd = end ?? (noEnd === 'notEnded' && start <= todayISO ? todayISO : start);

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
        title={!editing ? t('stormForm.newStorm') : endOnly ? t('storm.yourStorm') : t('storm.changeDates')}
        hint={fixedStart ? t('stormForm.endOnlyHint') : undefined}
      />
      <View style={styles.dates}>
        <View style={styles.fields}>
          <DateField
            label={t('stormForm.started')}
            value={formatMonthDay(start)}
            active={field === 'start'}
            onPress={fixedStart ? undefined : () => setField('start')}
          />
          <DateField
            label={t('stormForm.ended')}
            value={end ? formatMonthDay(end) : (noneLabel ?? '–')}
            active={field === 'end'}
            onPress={() => setField('end')}
            onClear={noneLabel && end ? () => setEnd(undefined) : undefined}
          />
        </View>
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
      <Button label={t('common.save')} disabled={!canSave} onPress={save} />
      <Button variant="link" label={onCancel ? t('common.cancel') : t('common.notNow')} onPress={onCancel ?? onClose} />
    </>
  );
}

interface DateFieldProps {
  label: string;
  value: string;
  active: boolean;
  onPress?: () => void; // none: shown, not changeable here
  onClear?: () => void; // an "×" that empties the field ("Ended" back to "Not ended yet")
}

// "Started" / "Ended": the selected one is what a calendar tap sets.
// The "×" sits beside the field's button, not in it, so a screen reader reaches both.
export function DateField({ label, value, active, onPress, onClear }: DateFieldProps) {
  return (
    <View style={styles.half}>
      <PressableScale
        style={[styles.field, onClear && styles.fieldClearable, active && styles.fieldActive]}
        disabled={!onPress}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityState={{ selected: active, disabled: !onPress }}
      >
        <Text style={typography.label}>{label}</Text>
        <Text style={typography.bodyStrong}>{value}</Text>
      </PressableScale>
      {onClear && (
        <PressableScale
          style={styles.clear}
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel={t('stormForm.clearEnd')}
          hitSlop={spacing.xs}
        >
          <Icon name="x" size={sizes.iconSm} color={colors.textSecondary} />
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Fields and the calendar, closer together than the sheet's sections.
  dates: { gap: spacing.sm },
  fields: { flexDirection: 'row', gap: spacing.md },
  field: {
    gap: spacing.xs / 2,
    paddingVertical: spacing.xs + spacing.xs / 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.field,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  fieldActive: { borderColor: colors.textPrimary },
  // Exactly half the row each, whatever they say: every field sits in the same wrapper, which grows
  // from 0 and may get narrower than its text. "Ended" shrank on the phone when its text went from
  // "Not ended yet" to a shorter date (P25).
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  // Room on the right for the "×", which sits over the field, centred top to bottom.
  fieldClearable: { paddingRight: spacing.md + sizes.iconSm + spacing.md },
  clear: { position: 'absolute', top: 0, bottom: 0, right: spacing.md, justifyContent: 'center' },
  summary: { textAlign: 'center' },
});
