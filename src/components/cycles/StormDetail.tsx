import { useState } from 'react';
import { addDays, formatMonthDay } from '../../domain/dateMath';
import { getStormSummary } from '../../domain/forecast';
import { useCycleStore } from '../../store/cycleStore';
import { colors, spacing } from '../../theme';
import Icon from '../Icon';
import SheetHeading from '../home/SheetHeading';
import { Button, Card, haptics, PressableScale, Row, RowList } from '../ui';

interface StormDetailProps {
  index: number; // oldest first, the current cycle's last
  todayISO: string;
  onBack?: () => void; // "Back" to the list; none when opened straight from a Home row
  onChangeDates: () => void;
  onDeleted: () => void;
}

interface Fact {
  key: string;
  icon: 'cloud-lightning' | 'calendar' | 'sun';
  label: string;
  value: string;
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

// Your cycles: one storm, read-only, before changing it. Its days, its cycle and the sunny peak;
// "Change the dates" opens the calendar (StormForm), with "Back" (to the list) under it when the
// list is where it came from, and
// a bin on the title's line deletes it, asking first. The only storm left can't be deleted.
export default function StormDetail({ index, todayISO, onBack, onChangeDates, onDeleted }: StormDetailProps) {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const deleteStorm = useCycleStore((s) => s.deleteStorm);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const storm = currentCycle ? [...history, currentCycle][index] : undefined;
  if (!settings || !currentCycle || !storm) return null;
  const summary = getStormSummary(settings, { currentCycle, history }, storm.periodStartDate, todayISO);
  if (!summary) return null;

  if (confirmingDelete) {
    return (
      <>
        <SheetHeading
          title="Delete this storm?"
          hint="Its days join the cycle before it, and your seasons and forecast are worked out again."
        />
        <Button
          label="Delete"
          variant="secondary"
          color={colors.caution}
          onPress={() => {
            if (deleteStorm(index)) haptics.success();
            onDeleted();
          }}
        />
        <Button variant="link" label="Keep it" onPress={() => setConfirmingDelete(false)} />
      </>
    );
  }

  const start = storm.periodStartDate;
  const end = summary.endDate;
  const facts: Fact[] = [
    {
      key: 'storm',
      icon: 'cloud-lightning',
      label: end
        ? `${formatMonthDay(start)} – ${summary.endLogged ? '' : '~'}${formatMonthDay(end)}`
        : `${formatMonthDay(start)} –`,
      value: summary.ongoing ? `Day ${summary.stormDays}` : plural(summary.stormDays, 'day'),
    },
    {
      key: 'cycle',
      icon: 'calendar',
      label: 'Cycle',
      value: summary.cycleLength
        ? `${formatMonthDay(start)} – ${formatMonthDay(addDays(start, summary.cycleLength - 1))} · ${plural(summary.cycleLength, 'day')}`
        : `Day ${summary.cycleDay} now`,
    },
  ];
  if (summary.sunnyPeak) {
    facts.push({ key: 'peak', icon: 'sun', label: 'Sunny peak', value: `~${formatMonthDay(summary.sunnyPeak)}` });
  }
  const canDelete = history.length > 0;

  return (
    <>
      <SheetHeading
        title="Your storm"
        right={
          canDelete && (
            <PressableScale
              onPress={() => setConfirmingDelete(true)}
              hitSlop={spacing.sm}
              accessibilityRole="button"
              accessibilityLabel="Delete this storm"
            >
              <Icon name="delete" color={colors.caution} />
            </PressableScale>
          )
        }
      />
      <Card>
        <RowList
          items={facts}
          keyOf={(fact) => fact.key}
          render={(fact) => <Row icon={fact.icon} label={fact.label} value={fact.value} />}
        />
      </Card>
      <Button label="Change the dates" onPress={onChangeDates} />
      {onBack && <Button variant="link" label="Back" onPress={onBack} />}
    </>
  );
}
