import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Icon from '../components/Icon';
import { Button, Card, SegmentedControl } from '../components/ui';
import { PAINTING_WEATHER, SKY_DAYS } from '../content/skies';
import { CycleStatus, getStatusForCycleDay } from '../domain/cycleStatus';
import { addDays } from '../domain/dateMath';
import { ForecastPhase, getStatusPhase } from '../domain/forecast';
import { LIGHT_RAIN_PAINTING } from '../domain/skies';
import { STORM_INCOMING_DAYS } from '../domain/weather';
import { getPaintingSource } from '../illustrations';
import { colors, radii, sizes, spacing, typography } from '../theme';

const STORM_LENGTH = 5;
const LENGTHS = ['21', '25', '28', '32', '35'] as const;
type Length = (typeof LENGTHS)[number];
const LENGTH_OPTIONS = LENGTHS.map((value) => ({ value, label: value }));

const THUMB_WIDTH = 96;
const THUMB_HEIGHT = 54;
const START = '2026-01-01'; // any date: only the day's place in the cycle matters

// What a reference day should look like, as the painting re-sort sorted them.
function dayKind(status: CycleStatus): string {
  if (status.kind === 'late') return 'Storm late';
  if (status.kind === 'period') return status.dayOfPeriod <= 3 ? 'Storm' : 'Clearing';
  if (status.phase === 'follicular') return status.stage === 'early' ? 'Rising' : 'Bright';
  if (status.phase === 'ovulation') return 'Full sun';
  return status.stage === 'late' || status.daysUntilExpectedPeriod <= STORM_INCOMING_DAYS ? 'Storm incoming' : 'Steady';
}

// The status of each day of a cycle of this length, storm days included (their cycle has no end yet).
function cycleStatuses(cycleLength: number): CycleStatus[] {
  const averages = { cycleLength, periodLength: STORM_LENGTH, variationWindow: 0 };
  const stormEnd = addDays(START, STORM_LENGTH - 1);
  return Array.from({ length: cycleLength }, (_, i) =>
    getStatusForCycleDay(
      averages,
      i < STORM_LENGTH ? { periodStartDate: START } : { periodStartDate: START, periodEndDate: stormEnd },
      addDays(START, i)
    )
  );
}

// Reference days 1-33 as a 28-day cycle meets them; 29-33 are the days after a late storm.
function referenceDays(): { day: number; kind: string; phase: ForecastPhase }[] {
  const statuses = cycleStatuses(28);
  return Array.from({ length: 33 }, (_, i) => {
    const day = i + 1;
    const status = statuses[i] ?? { kind: 'late' as const, daysLate: day - 28, referenceDay: day };
    return { day, kind: dayKind(status), phase: getStatusPhase(status) };
  });
}

// Dev builds only: every reference day with its paintings, each under its word and icon, and
// which reference day each day of a cycle uses, to check the sky table (src/content/skies.ts).
export default function SkyGallery() {
  const [open, setOpen] = useState(false);
  const [length, setLength] = useState<Length>('28');

  return (
    <View style={styles.gallery}>
      <Button variant="link" label={open ? 'Hide skies (dev)' : 'Show skies (dev)'} onPress={() => setOpen(!open)} />
      {open && (
        <>
          <Card style={styles.card}>
            <Text style={typography.bodyStrong}>Cycle day → reference day, by cycle length</Text>
            <SegmentedControl options={LENGTH_OPTIONS} value={length} onChange={setLength} />
            <View style={styles.strip}>
              {cycleStatuses(Number(length)).map((status, i) => (
                <View key={i} style={[styles.dayCell, { backgroundColor: colors.phaseTint[getStatusPhase(status)] }]}>
                  <Text style={typography.caption}>{i + 1}</Text>
                  <Text style={typography.bodyStrong}>{status.referenceDay}</Text>
                </View>
              ))}
            </View>
          </Card>

          {referenceDays().map(({ day, kind, phase }) => (
            <Card key={day} style={styles.card}>
              <View style={[styles.dayHeader, { backgroundColor: colors.phaseTint[phase] }]}>
                <Text style={typography.bodyStrong}>Day {day}</Text>
                <Text style={[typography.label, styles.kind]}>{kind}</Text>
              </View>
              <View style={styles.paintings}>
                {SKY_DAYS[day].map((painting) => {
                  const { icon, label } = PAINTING_WEATHER[painting];
                  return (
                    <View key={painting} style={styles.painting}>
                      <Image source={getPaintingSource(painting)} style={styles.thumb} resizeMode="cover" />
                      <View style={styles.word}>
                        <View style={styles.wordIcon}>
                          <Icon name={icon} size={sizes.iconSm} color={colors.textSecondary} />
                        </View>
                        <Text style={[typography.label, styles.wordText]} numberOfLines={2}>
                          {label}
                        </Text>
                      </View>
                      <Text style={typography.caption} numberOfLines={2}>
                        {painting.replace('shared-backup-', 'SB ')}
                        {painting === LIGHT_RAIN_PAINTING ? ' · light rain' : ''}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { gap: spacing.sm },
  card: { padding: spacing.lg, gap: spacing.md },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dayCell: { width: sizes.iconLg + spacing.lg, alignItems: 'center', paddingVertical: spacing.xs, borderRadius: radii.polaroid },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  kind: { color: colors.textSecondary },
  paintings: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  painting: { width: THUMB_WIDTH, gap: spacing.xs / 2 },
  thumb: { width: THUMB_WIDTH, height: THUMB_HEIGHT, borderRadius: radii.polaroid },
  word: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs / 2 },
  wordIcon: { flexShrink: 0 },
  wordText: { flexShrink: 1 },
});
