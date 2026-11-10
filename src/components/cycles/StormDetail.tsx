import { useEffect, useState } from 'react';
import { addDays, formatDateRange, formatMonthDay } from '../../domain/dateMath';
import { getStormSummary, StormSummary } from '../../domain/forecast';
import { useCycleStore } from '../../store/cycleStore';
import type { CycleRecord } from '../../domain/types';
import { colors, spacing } from '../../theme';
import Icon from '../Icon';
import SheetHeading from '../home/SheetHeading';
import { Button, Card, haptics, PressableScale, Row, RowList } from '../ui';
import { t } from '../../i18n';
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
  // The storm as it was when its delete was confirmed: the sheet keeps drawing through its close
  // (~250 ms), and the log read live would blank (the storm gone) or show the merged one (pain
  // test MIN-6).
  const [frozen, setFrozen] = useState<{ storm: CycleRecord; summary: StormSummary } | null>(null);
  useEffect(() => {
    setFrozen(null);
  }, [index]);

  const storm = frozen?.storm ?? (currentCycle ? [...history, currentCycle][index] : undefined);
  if (!settings || !storm) return null;
  const summary =
    frozen?.summary ?? (currentCycle ? getStormSummary(settings, { currentCycle, history }, storm.periodStartDate, todayISO) : undefined);
  if (!summary) return null;

  if (confirmingDelete) {
    return (
      <>
        <SheetHeading
          title={t('storm.delete.title')}
          hint={t('storm.delete.hint')}
        />
        <Button
          label={t('common.delete')}
          variant="secondary"
          color={colors.caution}
          onPress={() => {
            setFrozen({ storm, summary });
            if (deleteStorm(index)) haptics.success();
            onDeleted();
          }}
        />
        <Button variant="link" label={t('storm.delete.keep')} onPress={() => setConfirmingDelete(false)} />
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
        ? formatDateRange(start, end, !summary.endLogged)
        : t('date.openRange', { from: formatMonthDay(start) }),
      value: summary.ongoing ? t('cycle.dayN', { day: summary.stormDays }) : t('cycles.days', { count: summary.stormDays }),
    },
    {
      key: 'cycle',
      icon: 'calendar',
      label: t('storm.cycle'),
      value: summary.cycleLength
        ? `${formatDateRange(start, addDays(start, summary.cycleLength - 1))} · ${t('cycles.days', { count: summary.cycleLength })}`
        : t('cycles.dayNow', { day: summary.cycleDay ?? 1 }),
    },
  ];
  if (summary.sunnyPeak) {
    facts.push({ key: 'peak', icon: 'sun', label: t('storm.sunnyPeak'), value: `~${formatMonthDay(summary.sunnyPeak)}` });
  }
  const canDelete = history.length > 0;

  return (
    <>
      <SheetHeading
        title={t('storm.yourStorm')}
        right={
          canDelete && (
            <PressableScale
              onPress={() => setConfirmingDelete(true)}
              hitSlop={spacing.sm}
              accessibilityRole="button"
              accessibilityLabel={t('storm.delete.a11y')}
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
      <Button label={t('storm.changeDates')} onPress={onChangeDates} />
      {onBack && <Button variant="link" label={t('common.back')} onPress={onBack} />}
    </>
  );
}
