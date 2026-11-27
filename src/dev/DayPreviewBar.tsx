import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SKY_DAYS } from '../content/skies';
import { addDays, daysBetween } from '../domain/dateMath';
import { getPreviewCycle, getTodayStatus, useTodayStatus } from '../hooks/useTodayStatus';
import { resetPreviewDay, setPreviewDay, usePreviewDay } from '../store/previewDay';
import { colors, opacities, radii, Season, spacing, typography } from '../theme';
import type { CurrentCycle, CycleRecord, CycleSettings } from '../domain/types';

// Dev builds only (HomeScreen requires it under __DEV__): shows Home and Season on any day of the
// current cycle, and each of that day's paintings, without changing the phone's date. Display
// only: the journal and the Update sheet still save on the real today.

const LATE_SKY_DAYS = 5; // the storm late shows reference days 29-33, then stays on 33
const MAX_DAYS = 120; // far enough for any cycle the app takes to reach its late days
const SEASONS: { key: Season; label: string }[] = [
  { key: 'winter', label: 'Storm' },
  { key: 'spring', label: 'Spring' },
  { key: 'summer', label: 'Summer' },
  { key: 'autumn', label: 'Autumn' },
  { key: 'between', label: 'Late' },
];

// The days the bar steps through, as days from the real today: from the current cycle's first day
// to its fifth late one, and the first day of each season on the way.
export function getPreviewDays(
  settings: CycleSettings,
  currentCycle: CurrentCycle,
  history: CycleRecord[],
  realTodayISO: string
): { firstOffset: number; lastOffset: number; starts: Partial<Record<Season, number>> } {
  const firstOffset = daysBetween(realTodayISO, currentCycle.periodStartDate);
  const cycle = getPreviewCycle(settings, currentCycle, history, realTodayISO); // a storm under way ends as usual
  const starts: Partial<Record<Season, number>> = {};
  let lastOffset = firstOffset + MAX_DAYS - 1;
  for (let offset = firstOffset; offset <= lastOffset; offset++) {
    const { seasonKey } = getTodayStatus(settings, cycle, history, addDays(realTodayISO, offset), false);
    if (starts[seasonKey] === undefined) {
      starts[seasonKey] = offset;
      if (seasonKey === 'between') lastOffset = offset + LATE_SKY_DAYS - 1;
    }
  }
  return { firstOffset, lastOffset, starts };
}

export default function DayPreviewBar() {
  const today = useTodayStatus();
  const preview = usePreviewDay();
  if (!today) return null;

  const { settings, currentCycle, history, realTodayISO, status } = today;
  const { firstOffset, lastOffset, starts } = getPreviewDays(settings, currentCycle, history, realTodayISO);
  const goTo = (offsetDays: number) => setPreviewDay({ offsetDays, painting: null });

  const paintings = SKY_DAYS[status.referenceDay] ?? [];
  const pick = paintings.indexOf(today.painting);
  const nextPainting = () => setPreviewDay({ ...preview, painting: paintings[(pick + 1) % paintings.length] });

  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <Chip label="◀" onPress={() => goTo(preview.offsetDays - 1)} disabled={preview.offsetDays <= firstOffset} />
        <Text style={[typography.bodyStrong, styles.day]} numberOfLines={1}>
          {`Day ${today.cycleDayNumber} · ${today.seasonKey} · ref ${status.referenceDay} · ${today.painting}`}
        </Text>
        <Chip label="▶" onPress={() => goTo(preview.offsetDays + 1)} disabled={preview.offsetDays >= lastOffset} />
      </View>
      <View style={styles.row}>
        {SEASONS.map(({ key, label }) =>
          starts[key] === undefined ? null : (
            <Chip key={key} label={label} onPress={() => goTo(starts[key]!)} picked={today.seasonKey === key} />
          )
        )}
        {paintings.length > 1 && <Chip label={`Sky ${pick + 1}/${paintings.length}`} onPress={nextPainting} />}
        <Chip label="Today" onPress={resetPreviewDay} disabled={preview.offsetDays === 0 && !preview.painting} />
      </View>
    </View>
  );
}

function Chip({ label, onPress, disabled, picked }: { label: string; onPress: () => void; disabled?: boolean; picked?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: picked }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, picked && styles.chipPicked, disabled && styles.chipDisabled]}
    >
      <Text style={[typography.label, styles.chipText, picked && styles.chipTextPicked]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.xs, padding: spacing.sm, marginBottom: spacing.md, borderRadius: radii.field, backgroundColor: colors.surface },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  day: { flex: 1, textAlign: 'center' },
  chip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.badge },
  chipPicked: { backgroundColor: colors.handAccent },
  chipDisabled: { opacity: opacities.disabled },
  chipText: { color: colors.textPrimary },
  chipTextPicked: { color: colors.surfaceSolid },
});
