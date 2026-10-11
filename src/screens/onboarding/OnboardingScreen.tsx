import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Wordmark from '../../components/brand/Wordmark';
import StormCalendar from '../../components/home/StormCalendar';
import { DateField } from '../../components/home/StormForm';
import { Button, Card, Chip, haptics, PressableScale, ScreenBackground, SkyHeader, Stepper } from '../../components/ui';
import { addDays, formatMonthDay } from '../../domain/dateMath';
import {
  APPROX_START_OPTIONS,
  deriveInitialPeriodEndDate,
  getOnboardingStartBounds,
  ONBOARDING_DEFAULTS,
} from '../../domain/onboarding';
import { clampLength, LengthKind, LENGTH_BOUNDS } from '../../domain/settings';
import { getPaintingForDate } from '../../domain/skies';
import { useTodayISO } from '../../hooks/useTodayISO';
import { useCycleStore } from '../../store/cycleStore';
import { colors, durations, gradients, radii, sizes, spacing, typography } from '../../theme';

type Step = 'welcome' | 'start' | 'start-approx' | 'duration' | 'cycle';

// The dots count the three questions; 'start-approx' is a sub-screen of the first.
const QUESTION_INDEX: Partial<Record<Step, number>> = {
  start: 0,
  'start-approx': 0,
  duration: 1,
  cycle: 2,
};
const QUESTION_COUNT = 3;

// No cycle yet, so the welcome sky is a clear spring day.
const WELCOME_REFERENCE_DAY = 8;
const GRADIENT = gradients.season.spring;

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const completeOnboarding = useCycleStore((state) => state.completeOnboarding);
  const todayISO = useTodayISO();

  const [step, setStep] = useState<Step>('welcome');
  // Back from "duration" returns to the start screen that supplied the date.
  const [lastStartScreen, setLastStartScreen] = useState<Step>('start');
  const [startDate, setStartDate] = useState(todayISO);
  // The calendar's end, as when logging a storm: none means "Not ended yet".
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  const [field, setField] = useState<'start' | 'end'>('start');
  const [stormLength, setStormLength] = useState<number>(ONBOARDING_DEFAULTS.stormLength);
  const [cycleLength, setCycleLength] = useState<number>(ONBOARDING_DEFAULTS.cycleLength);

  const goTo = (next: Step) => {
    setStep(next);
  };

  const pickApproxStart = (daysAgo: number) => {
    setStartDate(addDays(todayISO, -daysAgo));
    setLastStartScreen('start-approx');
    goTo('duration');
  };

  const goBack = () => {
    if (step === 'start') return goTo('welcome');
    if (step === 'start-approx') return goTo('start');
    if (step === 'duration') return goTo(lastStartScreen);
    if (step === 'cycle') return goTo('duration');
  };

  // A start picked on the calendar: the end after it is kept, else back to "Not ended yet".
  const pickDay = (date: string) => {
    if (field === 'end') {
      setEndDate(date);
      return;
    }
    setStartDate(date);
    setEndDate((current) => (current && current >= date ? current : undefined));
    setField('end');
  };

  const finish = () => {
    haptics.success();
    // The calendar gives the end; a rough start still estimates it.
    const periodEndDate =
      lastStartScreen === 'start'
        ? endDate
        : deriveInitialPeriodEndDate(startDate, stormLength, todayISO);
    completeOnboarding(
      { averageCycleLength: cycleLength, averagePeriodLength: stormLength },
      {
        periodStartDate: startDate,
        ...(periodEndDate ? { periodEndDate } : {}),
      }
    );
  };

  // Dev builds only: lands straight on Home with a storm that started today.
  const skipWithSampleData = () =>
    completeOnboarding(
      {
        averageCycleLength: ONBOARDING_DEFAULTS.cycleLength,
        averagePeriodLength: ONBOARDING_DEFAULTS.stormLength,
      },
      { periodStartDate: todayISO }
    );

  const questionIndex = QUESTION_INDEX[step];
  // Pinned under the scrolling step, so Back / Continue never need a scroll (the storm calendar is tall).
  const footer =
    step === 'start' ? (
      <Footer
        onBack={goBack}
        onNext={() => {
          setLastStartScreen('start');
          goTo('duration');
        }}
      />
    ) : step === 'start-approx' ? (
      <Footer onBack={goBack} />
    ) : step === 'duration' ? (
      <Footer onBack={goBack} onNext={() => goTo('cycle')} />
    ) : step === 'cycle' ? (
      <Footer onBack={goBack} onNext={finish} nextLabel="See my forecast" />
    ) : null;

  return (
    <ScreenBackground gradient={GRADIENT}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + spacing.xl,
            paddingBottom: footer ? spacing.lg : insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <SkyHeader painting={getPaintingForDate(todayISO, WELCOME_REFERENCE_DAY)} season="spring" />

        <View style={styles.header}>
          <Wordmark />
          {questionIndex !== undefined && <ProgressDots index={questionIndex} count={QUESTION_COUNT} />}
        </View>

        {/* Keyed by step so each one fades in. */}
        <Animated.View key={step} entering={FadeIn.duration(durations.base)} style={styles.step}>
          {step === 'welcome' && (
            <>
              <View style={styles.welcome}>
                <Text style={typography.display} accessibilityRole="header">
                  Your personal weather app.
                </Text>
                <Text style={[typography.body, styles.lead]}>
                  Orage translates your cycle into a sky, so you can check it like the weather.
                </Text>
              </View>
              <View style={styles.actions}>
                <Button label="Let's begin" onPress={() => goTo('start')} />
                {__DEV__ && <Button variant="link" label="Skip with sample data (dev)" onPress={skipWithSampleData} />}
              </View>
            </>
          )}

          {step === 'start' && (
            <>
              <View style={styles.middle}>
                <Question title="When did your last storm start?" hint="Tap the day it began, then the day it ended." />
                <View style={styles.stormDates}>
                  <View style={styles.fields}>
                    <DateField
                      label="Started"
                      value={formatMonthDay(startDate)}
                      active={field === 'start'}
                      onPress={() => setField('start')}
                    />
                    <DateField
                      label="Ended"
                      value={endDate ? formatMonthDay(endDate) : 'Not ended yet'}
                      active={field === 'end'}
                      onPress={() => setField('end')}
                    />
                  </View>
                  <View style={styles.noneRow}>
                    <PressableScale
                      onPress={() => setEndDate(undefined)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: endDate === undefined }}
                    >
                      <Chip label="Not ended yet" selected={endDate === undefined} />
                    </PressableScale>
                  </View>
                  <StormCalendar
                    bounds={field === 'start' ? getOnboardingStartBounds(todayISO) : { min: startDate, max: todayISO }}
                    todayISO={todayISO}
                    band={{ start: startDate, end: endDate ?? todayISO }}
                    picked={endDate ? [startDate, endDate] : [startDate]}
                    onChange={pickDay}
                  />
                </View>
                <Button variant="link" label="I'm not sure of the exact day" onPress={() => goTo('start-approx')} />
              </View>
            </>
          )}

          {step === 'start-approx' && (
            <>
              <View style={styles.middle}>
                <Question
                  title="Roughly, when did it start?"
                  hint="A good guess is enough. You can change it later in Settings."
                />
                <View style={styles.chips}>
                  {APPROX_START_OPTIONS.map((option) => (
                    <PressableScale
                      key={option.label}
                      onPress={() => pickApproxStart(option.daysAgo)}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}
                    >
                      <Chip label={option.label} background={colors.surface} />
                    </PressableScale>
                  ))}
                </View>
              </View>
            </>
          )}

          {step === 'duration' && (
            <>
              <View style={styles.middle}>
                <Question
                  title="How many days does a storm usually last?"
                  hint={`Not sure? Keep ${ONBOARDING_DEFAULTS.stormLength} days. Orage learns your real rhythm after a few storms.`}
                />
                <LengthPicker kind="storm" value={stormLength} onChange={setStormLength} />
              </View>
            </>
          )}

          {step === 'cycle' && (
            <>
              <View style={styles.middle}>
                <Question
                  title="How many days usually pass between storms?"
                  hint={`Count from the start of one storm to the start of the next. Not sure? Keep ${ONBOARDING_DEFAULTS.cycleLength} days.`}
                />
                <LengthPicker kind="cycle" value={cycleLength} onChange={setCycleLength} />
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>{footer}</View>}
    </ScreenBackground>
  );
}

function Question({ title, hint }: { title: string; hint: string }) {
  return (
    <View style={styles.question}>
      <Text style={typography.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={[typography.body, styles.lead]}>{hint}</Text>
    </View>
  );
}

function LengthPicker({
  kind,
  value,
  onChange,
}: {
  kind: LengthKind;
  value: number;
  onChange: (days: number) => void;
}) {
  const { min, max } = LENGTH_BOUNDS[kind];
  const change = (delta: number) => {
    onChange(clampLength(kind, value + delta));
  };
  return (
    <Card style={styles.pickerCard}>
      <Stepper
        value={`${value} days`}
        onMinus={() => change(-1)}
        onPlus={() => change(1)}
        minusDisabled={value <= min}
        plusDisabled={value >= max}
        minusLabel="One day less"
        plusLabel="One day more"
      />
    </Card>
  );
}

function Footer({
  onBack,
  onNext,
  nextLabel = 'Continue',
}: {
  onBack: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  return (
    <View style={styles.footerRow}>
      <Button variant="link" icon="arrow-left" label="Back" onPress={onBack} />
      {onNext && <Button label={nextLabel} onPress={onNext} />}
    </View>
  );
}

function ProgressDots({ index, count }: { index: number; count: number }) {
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Question ${index + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.dotActive, i < index && styles.dotDone]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: spacing.section,
    paddingHorizontal: sizes.screenGutter,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: sizes.wordmarkHeight,
  },
  step: { flexGrow: 1, gap: spacing.xxl },
  welcome: { flexGrow: 1, justifyContent: 'center', gap: spacing.lg },
  question: { gap: spacing.sm },
  lead: { color: colors.textSecondary },
  actions: { gap: spacing.lg },
  // The storm screen's layout (StormForm): fields, the "Not ended yet" row, the calendar.
  stormDates: { gap: spacing.sm },
  fields: { flexDirection: 'row', gap: spacing.md },
  noneRow: { flexDirection: 'row', minHeight: sizes.chipHeight },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pickerCard: { paddingTop: spacing.lg },
  // Question + its control, centered in the space above the footer (short steps float mid-screen).
  middle: { flexGrow: 1, justifyContent: 'center', gap: spacing.xxl },
  footer: { paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: { flexDirection: 'row', gap: spacing.sm },
  dot: {
    width: sizes.todayDot,
    height: sizes.todayDot,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
  },
  dotActive: {
    width: sizes.accentDot * 2,
    backgroundColor: colors.textPrimary,
  },
  dotDone: { backgroundColor: colors.textSecondary },
});
