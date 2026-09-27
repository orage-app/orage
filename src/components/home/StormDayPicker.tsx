import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { daysBetween, formatFullMonthDay, formatWeekdayDay } from '../../domain/dateMath';
import { DateBounds } from '../../domain/settings';
import { getRecentDays } from '../../domain/stormLog';
import { sizes, spacing } from '../../theme';
import { Chip, haptics, PressableScale } from '../ui';

interface StormDayPickerProps {
  bounds: DateBounds; // only these days can be picked
  todayISO: string;
  value: string;
  onChange: (dateISO: string) => void;
}

// The picker works in local calendar days; the app's ISO dates are plain calendar days too.
function toPickerDate(dateISO: string): Date {
  const [year, month, day] = dateISO.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function fromPickerDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayLabel(dateISO: string, todayISO: string): string {
  const daysAgo = daysBetween(dateISO, todayISO);
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return formatWeekdayDay(dateISO);
}

// Update sheet: a row of the recent days a storm can be set to, plus "Other date…" for older
// ones (native calendar; not on web).
export default function StormDayPicker({ bounds, todayISO, value, onChange }: StormDayPickerProps) {
  const [showIOSCalendar, setShowIOSCalendar] = useState(false);
  const recent = getRecentDays(bounds);
  const olderPossible = !bounds.min || bounds.min < recent[recent.length - 1];
  const otherPicked = !recent.includes(value);

  const pick = (dateISO: string) => {
    if (dateISO === value) return;
    haptics.select();
    onChange(dateISO);
  };

  const pickerProps = {
    value: toPickerDate(value),
    mode: 'date' as const,
    minimumDate: bounds.min ? toPickerDate(bounds.min) : undefined,
    maximumDate: toPickerDate(bounds.max),
  };

  const onCalendarChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'set' && date) pick(fromPickerDate(date));
  };

  const openCalendar = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ ...pickerProps, onChange: onCalendarChange });
    } else {
      setShowIOSCalendar((shown) => !shown);
    }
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
        {Platform.OS !== 'web' && olderPossible && (
          <PressableScale
            onPress={openCalendar}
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
      {Platform.OS === 'ios' && showIOSCalendar && (
        <DateTimePicker {...pickerProps} display="inline" onChange={onCalendarChange} />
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
