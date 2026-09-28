import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { daysBetween, formatFullMonthDay } from '../../domain/dateMath';
import { getNewStormBounds, getStormEndBounds, isSoonAfterStorm } from '../../domain/stormLog';
import { CurrentCycle } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import { colors, spacing, typography } from '../../theme';
import { Button, Card, haptics, Row, RowList } from '../ui';
import StormDayPicker from './StormDayPicker';

interface StormSheetProps {
  currentCycle: CurrentCycle;
  todayISO: string;
  onClose: () => void;
}

function pluralDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

interface Choice {
  key: string;
  icon: 'cloud-drizzle' | 'cloud-lightning';
  label: string;
  note: string;
  onPress: () => void;
}

// Content of Home's "Update" sheet. It first asks what's going on: light rain (marks today, the
// cycle stays as it is; hidden during a storm) or the storm starting / stopping. The storm choice
// then asks the day: while a storm is under way when it stopped, otherwise when a new one started.
// A start soon after the last storm asks whether it's the same storm ("It wasn't over") or a new
// cycle. Only days the storm rules allow can be picked.
export default function StormSheet({ currentCycle, todayISO, onClose }: StormSheetProps) {
  const confirmPeriodStarted = useCycleStore((s) => s.confirmPeriodStarted);
  const confirmPeriodStopped = useCycleStore((s) => s.confirmPeriodStopped);
  const reopenStorm = useCycleStore((s) => s.reopenStorm);
  const lightRainToday = useLogStore((s) => s.lightRainDays.includes(todayISO));
  const setLightRain = useLogStore((s) => s.setLightRain);
  const [step, setStep] = useState<'choose' | 'storm'>('choose');
  const [date, setDate] = useState(todayISO);
  const [asking, setAsking] = useState(false);

  const done = (applied: boolean) => {
    if (applied) haptics.success();
    onClose();
  };

  const back = <Button variant="link" label="Back" onPress={() => setStep('choose')} />;
  const lastEnd = currentCycle.periodEndDate;
  const endBounds = getStormEndBounds(currentCycle, todayISO);

  if (step === 'choose') {
    const choices: Choice[] = [];
    if (!endBounds) {
      choices.push({
        key: 'light-rain',
        icon: 'cloud-drizzle',
        label: lightRainToday ? 'No light rain after all' : 'Light rain',
        note: lightRainToday ? 'Takes the light rain off today.' : 'A little rain, not a storm. Your seasons stay as they are.',
        onPress: () => {
          setLightRain(todayISO, !lightRainToday);
          done(true);
        },
      });
    }
    choices.push({
      key: 'storm',
      icon: 'cloud-lightning',
      label: endBounds ? 'Storm stopped' : 'Storm started',
      note: endBounds ? 'Pick the day it stopped.' : 'Pick the day it started.',
      onPress: () => {
        haptics.select();
        setStep('storm');
      },
    });

    return (
      <>
        <Heading title="What's going on?" />
        <Card>
          <RowList
            items={choices}
            keyOf={(choice) => choice.key}
            render={(choice) => <Row icon={choice.icon} label={choice.label} note={choice.note} onPress={choice.onPress} />}
          />
        </Card>
        <Button variant="link" label="Not now" onPress={onClose} />
      </>
    );
  }

  // Storm under way: when did it stop?
  if (endBounds) {
    return (
      <>
        <Heading title="Has the storm passed?" hint="Pick the day it stopped, so the forecast learns how long your storms last." />
        <StormDayPicker bounds={endBounds} todayISO={todayISO} value={date} onChange={setDate} />
        <Button label="It stopped" onPress={() => done(confirmPeriodStopped(date, todayISO))} />
        {back}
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
        {back}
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
      {back}
    </>
  );
}

function Heading({ title, hint }: { title: string; hint?: string }) {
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
});
