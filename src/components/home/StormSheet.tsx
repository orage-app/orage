import { useState } from 'react';
import { getUpdateTarget } from '../../domain/stormLog';
import { CurrentCycle } from '../../domain/types';
import { useCycleStore } from '../../store/cycleStore';
import { useLogStore } from '../../store/logStore';
import { Button, Card, haptics, Row, RowList } from '../ui';
import SheetHeading from './SheetHeading';
import StormForm from './StormForm';

interface StormSheetProps {
  currentCycle: CurrentCycle;
  todayISO: string;
  onClose: () => void;
  startOnStorm?: boolean; // opened from a storm reminder
}

interface Choice {
  key: string;
  icon: 'cloud-drizzle' | 'cloud-lightning';
  label: string;
  note: string;
  onPress: () => void;
}

// Content of Home's "Update" sheet: Storm or Light rain. Storm opens the storm screen (StormForm)
// on the storm under way or ending today (its end only: moving or deleting a storm is Your
// cycles' job), otherwise on a new storm starting today. While a storm is under way, and from a
// storm reminder, it opens straight on the storm screen. Light rain marks today only and never
// touches the cycle.
export default function StormSheet({ currentCycle, todayISO, onClose, startOnStorm = false }: StormSheetProps) {
  const history = useCycleStore((s) => s.history);
  const lightRainToday = useLogStore((s) => s.lightRainDays.includes(todayISO));
  const setLightRain = useLogStore((s) => s.setLightRain);
  const stormUnderWay = !currentCycle.periodEndDate;
  const straightToStorm = startOnStorm || stormUnderWay;
  const [step, setStep] = useState<'choose' | 'storm'>(straightToStorm ? 'storm' : 'choose');
  const target = getUpdateTarget({ currentCycle, history }, todayISO);

  if (step === 'storm') {
    return (
      <StormForm
        index={target}
        todayISO={todayISO}
        onClose={onClose}
        onCancel={straightToStorm ? undefined : () => setStep('choose')}
        endOnly
      />
    );
  }

  const choices: Choice[] = [
    {
      key: 'storm',
      icon: 'cloud-lightning',
      label: 'Storm',
      note: target === null ? 'When it started, and when it ended.' : 'When your storm ended.',
      onPress: () => setStep('storm'),
    },
    {
      key: 'light-rain',
      icon: 'cloud-drizzle',
      label: lightRainToday ? 'No light rain after all' : 'Light rain',
      note: lightRainToday ? 'Takes the light rain off today.' : 'A little rain, not a storm. Your seasons stay as they are.',
      onPress: () => {
        setLightRain(todayISO, !lightRainToday);
        haptics.success();
        onClose();
      },
    },
  ];

  return (
    <>
      <SheetHeading title="What's going on?" />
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
