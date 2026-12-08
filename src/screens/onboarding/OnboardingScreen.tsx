import { useRef, useState } from 'react';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRestoreFromFile } from '../../components/backup/useRestoreFromFile';
import Wordmark from '../../components/brand/Wordmark';
import StormCalendar from '../../components/home/StormCalendar';
import DottedWord from '../../components/home/DottedWord';
import SheetHeading from '../../components/home/SheetHeading';
import { DateField } from '../../components/home/StormForm';
import {
  Button,
  Chip,
  FadeInView,
  haptics,
  PressableScale,
  ScreenBackground,
  SheetModal,
  SkyHeader,
} from '../../components/ui';
import { addDays, formatMonthDay } from '../../domain/dateMath';
import {
  APPROX_START_OPTIONS,
  getOnboardingCycle,
  getOnboardingSettings,
  getOnboardingStartBounds,
  splitAroundWord,
  ONBOARDING_DEFAULTS,
  OnboardingStep,
  previousOnboardingStep,
} from '../../domain/onboarding';
import { getPaintingForDate } from '../../domain/skies';
import { useHardwareBack } from '../../hooks/useHardwareBack';
import { useTodayISO } from '../../hooks/useTodayISO';
import { useCycleStore } from '../../store/cycleStore';
import LengthPicker from './LengthPicker';
import { colors, gradients, radii, sizes, spacing, typography } from '../../theme';
import { t } from '../../i18n';

type Step = OnboardingStep;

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
  // A new phone with a backup skips the questions: the restored storms take their place.
  const restore = useRestoreFromFile(false);

  const [step, setStep] = useState<Step>('welcome');
  // Back from "duration" returns to the start screen that supplied the date.
  const [lastStartScreen, setLastStartScreen] = useState<'start' | 'start-approx'>('start');
  const [startDate, setStartDate] = useState(todayISO);
  // The calendar's end, as when logging a storm: none means "Not ended yet".
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  const [field, setField] = useState<'start' | 'end'>('start');
  const [stormLength, setStormLength] = useState<number>(ONBOARDING_DEFAULTS.stormLength);
  const [cycleLength, setCycleLength] = useState<number>(ONBOARDING_DEFAULTS.cycleLength);
  const [cycleVaries, setCycleVaries] = useState(false); // "It varies a lot"
  const pickCycleLength = (days: number) => {
    setCycleLength(days);
    setCycleVaries(false);
  };

  const goTo = (next: Step) => {
    setStep(next);
  };

  // A rough start drops the calendar's end, which could fall before it.
  const pickApproxStart = (daysAgo: number) => {
    setStartDate(addDays(todayISO, -daysAgo));
    setEndDate(undefined);
    setField('start');
    setLastStartScreen('start-approx');
    goTo('duration');
  };

  const previous = previousOnboardingStep(step, lastStartScreen);
  const goBack = () => {
    if (previous) goTo(previous);
  };
  // Android's back steps back too; on Welcome it leaves the app as usual.
  useHardwareBack(previous !== undefined, goBack);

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
    completeOnboarding(
      getOnboardingSettings(cycleLength, stormLength, cycleVaries),
      getOnboardingCycle(lastStartScreen === 'start', startDate, endDate, stormLength, todayISO)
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
      <Footer onBack={goBack} onNext={finish} nextLabel={t('onboarding.seeForecast')} />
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
        <FadeInView key={step} style={styles.step}>
          {step === 'welcome' && (
            <>
              <View style={styles.welcome}>
                <Text style={typography.display} accessibilityRole="header">
                  {t('onboarding.welcome.title')}
                </Text>
                <Text style={[typography.body, styles.lead]}>{t('onboarding.welcome.lead')}</Text>
              </View>
              <View style={styles.actions}>
                <Button label={t('onboarding.begin')} onPress={() => goTo('start')} />
                <Button variant="link" label={t('backup.restoreFromFile')} onPress={restore.choose} />
                {__DEV__ && <Button variant="link" label="Skip with sample data (dev)" onPress={skipWithSampleData} />}
              </View>
            </>
          )}

          {step === 'start' && (
            <>
              <View style={styles.middle}>
                <StormQuestion />
                <View style={styles.stormDates}>
                  <View style={styles.fields}>
                    <DateField
                      label={t('stormForm.started')}
                      value={formatMonthDay(startDate)}
                      active={field === 'start'}
                      onPress={() => setField('start')}
                    />
                    <DateField
                      label={t('stormForm.ended')}
                      value={endDate ? formatMonthDay(endDate) : t('stormForm.notEnded')}
                      active={field === 'end'}
                      onPress={() => setField('end')}
                      onClear={endDate ? () => setEndDate(undefined) : undefined}
                    />
                  </View>
                  <StormCalendar
                    bounds={field === 'start' ? getOnboardingStartBounds(todayISO) : { min: startDate, max: todayISO }}
                    todayISO={todayISO}
                    band={{ start: startDate, end: endDate ?? todayISO }}
                    picked={endDate ? [startDate, endDate] : [startDate]}
                    onChange={pickDay}
                  />
                </View>
                <Button variant="link" label={t('onboarding.notSure')} onPress={() => goTo('start-approx')} />
              </View>
            </>
          )}

          {step === 'start-approx' && (
            <>
              <View style={styles.middle}>
                <Question
                  title={t('onboarding.approx.title')}
                  hint={t('onboarding.approx.hint')}
                />
                <View style={styles.chips}>
                  {APPROX_START_OPTIONS.map((option) => (
                    <PressableScale
                      key={option.daysAgo}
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
                  title={t('onboarding.duration.title')}
                  hint={t('onboarding.duration.hint', { count: ONBOARDING_DEFAULTS.stormLength })}
                />
                <LengthPicker kind="storm" value={stormLength} onChange={setStormLength} />
              </View>
            </>
          )}

          {step === 'cycle' && (
            <>
              <View style={styles.middle}>
                <Question
                  title={t('onboarding.cycle.title')}
                  hint={t('onboarding.cycle.hint', { count: ONBOARDING_DEFAULTS.cycleLength })}
                />
                <LengthPicker
                  kind="cycle"
                  value={cycleLength}
                  onChange={pickCycleLength}
                  varies={cycleVaries}
                  onVaries={() => setCycleVaries(true)}
                />
              </View>
            </>
          )}
        </FadeInView>
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>{footer}</View>}
      {restore.sheet}
    </ScreenBackground>
  );
}

// The first question. "storm" in it has a dotted underline and opens a small sheet saying plainly
// what the storm is, the one place Orage does (testers T11, T12; like the season's name on Home, T5).
function StormQuestion() {
  const sheetRef = useRef<BottomSheetModal>(null);
  const open = () => sheetRef.current?.present();
  const title = t('onboarding.start.title');
  return (
    <View style={styles.question}>
      <View
        style={styles.titleRow}
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
        accessibilityHint={t('onboarding.start.stormHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={open}
      >
        {splitAroundWord(title, t('onboarding.start.stormWord')).map((part, i) =>
          part.word ? (
            <View key={i} style={styles.wordGroup}>
              {part.before !== '' && <Text style={typography.title}>{part.before}</Text>}
              <DottedWord
                word={part.word}
                textStyle={typography.title}
                accessibilityHint={t('onboarding.start.stormHint')}
                onPress={open}
              />
              {part.after !== '' && <Text style={typography.title}>{part.after}</Text>}
            </View>
          ) : (
            <Text key={i} style={typography.title}>
              {part.before}
            </Text>
          )
        )}
      </View>
      <Text style={[typography.body, styles.lead]}>{t('onboarding.start.hint')}</Text>
      <SheetModal sheetRef={sheetRef}>
        <SheetHeading title={t('onboarding.start.stormTitle')} hint={t('onboarding.start.storm')} />
      </SheetModal>
    </View>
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

function Footer({
  onBack,
  onNext,
  nextLabel = t('common.continue'),
}: {
  onBack: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  return (
    <View style={styles.footerRow}>
      <Button variant="link" icon="arrow-left" label={t('common.back')} onPress={onBack} />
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
      accessibilityLabel={t('onboarding.progress', { index: index + 1, count })}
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
  // The storm question's title, word by word so "storm" can carry its dotted underline and still wrap
  // like a sentence; a word with its punctuation (« tempête ? ») never splits.
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  wordGroup: { flexDirection: 'row', alignItems: 'flex-start' },
  lead: { color: colors.textSecondary },
  actions: { gap: spacing.lg },
  // The storm screen's layout (StormForm): fields (an "×" in Ended for "Not ended yet"), the calendar.
  stormDates: { gap: spacing.sm },
  fields: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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
    width: sizes.stepDot,
    height: sizes.stepDot,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSolid,
  },
  dotActive: {
    width: spacing.lg,
    backgroundColor: colors.textPrimary,
  },
  dotDone: { backgroundColor: colors.textSecondary },
});
