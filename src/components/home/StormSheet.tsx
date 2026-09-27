import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { daysBetween, formatFullMonthDay } from '../../domain/dateMath';
import { getNewStormBounds, getStormEndBounds, isSoonAfterStorm } from '../../domain/stormLog';
import { CurrentCycle } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { colors, spacing, typography } from '../../theme';
import { Button, haptics } from '../ui';
import StormDayPicker from './StormDayPicker';

interface StormSheetProps {
  currentCycle: CurrentCycle;
  todayISO: string;
  onClose: () => void;
}

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

// Content of Home's "Update" sheet. While a storm is under way it asks when it stopped;
// otherwise when a new one started. A start soon after the last storm asks whether it's the
// same storm ("It wasn't over") or a new cycle. Only days the storm rules allow can be picked.
export default function StormSheet({ currentCycle, todayISO, onClose }: StormSheetProps) {
  const confirmPeriodStarted = useCycleStore((s) => s.confirmPeriodStarted);
  const confirmPeriodStopped = useCycleStore((s) => s.confirmPeriodStopped);
  const reopenStorm = useCycleStore((s) => s.reopenStorm);
  const [date, setDate] = useState(todayISO);
  const [asking, setAsking] = useState(false);

  const done = (applied: boolean) => {
    if (applied) haptics.success();
    onClose();
  };

  const notNow = <Button variant="link" label="Not now" onPress={onClose} />;
  const lastEnd = currentCycle.periodEndDate;

  // Storm under way: when did it stop?
  const endBounds = getStormEndBounds(currentCycle, todayISO);
  if (endBounds) {
    return (
      <>
        <Heading title="Has the storm passed?" hint="Pick the day it stopped, so the forecast learns how long your storms last." />
        <StormDayPicker bounds={endBounds} todayISO={todayISO} value={date} onChange={setDate} />
        <Button label="It stopped" onPress={() => done(confirmPeriodStopped(date, todayISO))} />
        {notNow}
      </>
    );
  }

  const reopen = <Button variant={asking ? 'secondary' : 'primary'} label="It wasn't over" onPress={() => done(reopenStorm())} />;

  // Marked over today: no day fits a new storm yet, so the only change is taking that back.
  const startBounds = getNewStormBounds(currentCycle, todayISO);
  if (!startBounds || !lastEnd) {
    return (
      <>
        <Heading
          title="Is the storm still going?"
          hint="It was marked as over today. If it isn't over, reopen it and it carries on where it was."
        />
        {reopen}
        {notNow}
      </>
    );
  }

  if (asking) {
    return (
      <>
        <Heading
          title="Same storm, or a new cycle?"
          hint={`The last storm ended ${formatFullMonthDay(lastEnd)}, ${pluralDays(daysBetween(lastEnd, date))} before. If it wasn't really over, reopen it. Otherwise a new cycle starts ${formatFullMonthDay(date)}.`}
        />
        <Button label="New cycle" onPress={() => done(confirmPeriodStarted(date, todayISO))} />
        {reopen}
        <Button variant="link" label="Back" onPress={() => setAsking(false)} />
      </>
    );
  }

  return (
    <>
      <Heading title="Has a storm started?" hint="Pick the day it started. Your seasons and forecast will start over from that day." />
      <StormDayPicker bounds={startBounds} todayISO={todayISO} value={date} onChange={setDate} />
      <Button
        label="It started"
        onPress={() =>
          isSoonAfterStorm(currentCycle, date) ? setAsking(true) : done(confirmPeriodStarted(date, todayISO))
        }
      />
      {notNow}
    </>
  );
}

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <View style={styles.heading}>
      <Text style={typography.cardTitle}>{title}</Text>
      <Text style={[typography.body, styles.hint]}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  hint: { color: colors.textSecondary },
});
