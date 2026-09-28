import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { daysBetween, formatFullMonthDay, formatWeekdayDay } from '../../domain/dateMath';
import { DateBounds } from '../../domain/settings';
import { getRecentDays } from '../../domain/stormLog';
import { sizes, spacing } from '../../theme';
import { Chip, haptics, PressableScale } from '../ui';
import StormCalendar from './StormCalendar';

interface StormDayPickerProps {
  bounds: DateBounds; // only these days can be picked
  todayISO: string;
  value: string;
  onChange: (dateISO: string) => void;
}

function dayLabel(dateISO: string, todayISO: string): string {
  const daysAgo = daysBetween(dateISO, todayISO);
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return formatWeekdayDay(dateISO);
}

// Update sheet: a row of the recent days a storm can be set to, plus "Other date…" opening a
// month calendar for older ones (the same Orage calendar on every platform).
export default function StormDayPicker({ bounds, todayISO, value, onChange }: StormDayPickerProps) {
  const [showCalendar, setShowCalendar] = useState(false);
  const recent = getRecentDays(bounds);
  const olderPossible = !bounds.min || bounds.min < recent[recent.length - 1];
  const otherPicked = !recent.includes(value);

  const pick = (dateISO: string) => {
    if (dateISO === value) return;
    haptics.select();
    onChange(dateISO);
  };

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.row}
      >
        {recent.map((dateISO) => (
          <PressableScale
            key={dateISO}
            onPress={() => pick(dateISO)}
            accessibilityRole="button"
            accessibilityState={{ selected: dateISO === value }}
          >
            <Chip label={dayLabel(dateISO, todayISO)} selected={dateISO === value} />
          </PressableScale>
        ))}
        {olderPossible && (
          <PressableScale
            onPress={() => setShowCalendar((shown) => !shown)}
            accessibilityRole="button"
            accessibilityLabel={otherPicked ? `${formatFullMonthDay(value)}, pick another date` : 'Pick another date'}
          >
            <Chip
              icon="calendar"
              label={otherPicked ? formatFullMonthDay(value) : 'Other date…'}
              selected={otherPicked}
            />
          </PressableScale>
        )}
      </ScrollView>
      {showCalendar && (
        <StormCalendar
          bounds={bounds}
          todayISO={todayISO}
          value={value}
          onChange={(dateISO) => {
            pick(dateISO);
            setShowCalendar(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  // Bleeds to the sheet edges so the row scrolls under the gutter.
  bleed: { marginHorizontal: -sizes.screenGutter },
  row: { gap: spacing.sm, paddingHorizontal: sizes.screenGutter },
});
