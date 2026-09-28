import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BottomSheetScrollView, BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import ConfirmCard from '../components/journal/ConfirmCard';
import HandButton from '../components/journal/HandButton';
import { MoodBoard, MoodRow } from '../components/journal/MoodBubbles';
import PaperPage, { ScallopedPaper } from '../components/journal/PaperPage';
import SkyPolaroid, { skyCaption } from '../components/journal/SkyPolaroid';
import { haptics, SheetHandle, SheetScreen } from '../components/ui';
import { formatFullMonthDay, formatLongDate, getTodayISO } from '../domain/dateMath';
import { getCycleStatus } from '../domain/cycleStatus';
import {
  buildDayLog,
  buildSkippedLog,
  canOpenJournal,
  getJournalDays,
  getNeighbourJournalDays,
  getSkyChoices,
  JournalDraft,
  MAX_MOODS,
  SkyChoice,
} from '../domain/journal';
import { DayLog, JournalSky } from '../domain/types';
import { getIllustrationVariantForDate } from '../illustrations';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { colors, radii, sizes, spacing, typography } from '../theme';

type JournalRouteProp = RouteProp<RootStackParamList, 'Journal'>;
const STEPS = ['intro', 'sky', 'mood', 'note'] as const;
type Step = (typeof STEPS)[number];
type Confirming = 'save' | 'skip' | 'leave' | null;

const EMPTY_DRAFT: JournalDraft = { mood: [], notes: '' };

const CONFIRM_COPY: Record<Exclude<Confirming, null>, { message: string; confirmLabel: string }> = {
  save: { message: 'Save this page for today?', confirmLabel: 'Save' },
  skip: { message: "Let today's page rest?", confirmLabel: 'Let it rest' },
  leave: { message: 'Close without saving this page?', confirmLabel: 'Close' },
};

function hasDraft(draft: JournalDraft): boolean {
  return !!draft.sky || draft.mood.length > 0 || draft.notes.trim().length > 0;
}

export default function JournalScreen() {
  const route = useRoute<JournalRouteProp>();
  const insets = useSafeAreaInsets();
  const todayISO = getTodayISO();
  const logsByDate = useLogStore((s) => s.logsByDate);
  const setLog = useLogStore((s) => s.setLog);
  // Only today and past pages open; anything else falls back to today.
  const [date, setDate] = useState(() => {
    const requested = route.params?.date ?? todayISO;
    return canOpenJournal(requested, todayISO, !!logsByDate[requested]) ? requested : todayISO;
  });
  const log = logsByDate[date];

  const [step, setStep] = useState<Step>('intro');
  const goToStep = (delta: number) => setStep(STEPS[STEPS.indexOf(step) + delta]);
  const [draft, setDraft] = useState<JournalDraft>(EMPTY_DRAFT);
  const [confirming, setConfirming] = useState<Confirming>(null);

  // Today without a page is written; every other open day already has one.
  const mode = log ? 'read' : 'write';
  const neighbours = getNeighbourJournalDays(getJournalDays(Object.keys(logsByDate), todayISO), date);
  const sheet = useRef<SheetHandle>(null);
  const close = () => sheet.current?.close();

  const confirm = () => {
    if (confirming === 'leave') {
      setConfirming(null);
      sheet.current?.forceClose();
      return;
    }
    setLog(confirming === 'skip' ? buildSkippedLog(date) : buildDayLog(date, draft));
    haptics.success();
    setConfirming(null);
  };

  return (
    // Nothing is saved until "Finish journaling", so leaving mid-page (Close, back, drag) asks first.
    <SheetScreen
      ref={sheet}
      snapPoints={['94%']}
      backgroundComponent={ScallopedPaper}
      handleTopInset={sizes.scallopDepth + spacing.sm}
      canClose={!(mode === 'write' && hasDraft(draft))}
      onBlockedClose={() => setConfirming('leave')}
    >
      <PaperPage>
        <BottomSheetScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}
          keyboardShouldPersistTaps="handled"
        >
          {mode === 'write' && step !== 'intro' ? (
            <View style={styles.navRow}>
              <TextLink label="Back" arrow="left" onPress={() => goToStep(-1)} />
              <TextLink label="Close" onPress={close} />
            </View>
          ) : (
            <DayNav {...neighbours} onChange={setDate} onClose={close} />
          )}

          <Text style={[typography.cardTitle, styles.date]}>{formatLongDate(date)}</Text>

          {mode === 'write' && (
            <WritePage
              date={date}
              step={step}
              draft={draft}
              todayISO={todayISO}
              onDraftChange={setDraft}
              onNext={() => goToStep(1)}
              onFinish={() => setConfirming('save')}
              onSkip={() => setConfirming('skip')}
            />
          )}
          {log && <ReadPage log={log} />}

          {mode === 'read' && (
            <View style={styles.footer}>
              <HandButton label="Close" tone="quiet" onPress={close} />
            </View>
          )}
        </BottomSheetScrollView>

        <ConfirmCard
          visible={confirming !== null}
          message={confirming ? CONFIRM_COPY[confirming].message : ''}
          confirmLabel={confirming ? CONFIRM_COPY[confirming].confirmLabel : ''}
          onConfirm={confirm}
          onCancel={() => setConfirming(null)}
        />
      </PaperPage>
    </SheetScreen>
  );
}

interface TextLinkProps {
  label: string;
  arrow?: 'left' | 'right';
  accessibilityLabel?: string;
  onPress: () => void;
}

function TextLink({ label, arrow, accessibilityLabel, onPress }: TextLinkProps) {
  const icon = arrow && <Icon name={`arrow-${arrow}`} size={sizes.iconMd} color={colors.handInk} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={styles.link}
    >
      {arrow === 'left' && icon}
      <Text style={typography.handButton}>{label}</Text>
      {arrow === 'right' && icon}
    </Pressable>
  );
}


interface DayNavProps {
  previous?: string;
  next?: string;
  onChange: (date: string) => void;
  onClose: () => void;
}

// "← June 9    June 11 →": jumps between pages that exist, up to today, where "Close" takes
// the arrow's place.
function DayNav({ previous, next, onChange, onClose }: DayNavProps) {
  return (
    <View style={styles.navRow}>
      {previous ? (
        <TextLink
          label={formatFullMonthDay(previous)}
          arrow="left"
          accessibilityLabel={`Previous page, ${formatFullMonthDay(previous)}`}
          onPress={() => onChange(previous)}
        />
      ) : (
        <View />
      )}
      {next ? (
        <TextLink
          label={formatFullMonthDay(next)}
          arrow="right"
          accessibilityLabel={`Next page, ${formatFullMonthDay(next)}`}
          onPress={() => onChange(next)}
        />
      ) : (
        <TextLink label="Close" onPress={onClose} />
      )}
    </View>
  );
}

interface WritePageProps {
  date: string;
  step: Step;
  draft: JournalDraft;
  todayISO: string;
  onDraftChange: (draft: JournalDraft) => void;
  onNext: () => void;
  onFinish: () => void;
  onSkip: () => void;
}

function WritePage({ date, step, draft, todayISO, onDraftChange, onNext, onFinish, onSkip }: WritePageProps) {
  if (step === 'intro') {
    return (
      <View style={styles.intro}>
        <Text style={[typography.prompt, styles.centered]}>How do you feel today?</Text>
        <Text style={[typography.body, styles.hint, styles.centered]}>
          Pick a sky, a few moods and some words for today - or let the page rest.
        </Text>
        <View style={styles.introActions}>
          <HandButton label="Start journaling" onPress={onNext} />
          <HandButton label="I don't feel journaling today" tone="quiet" onPress={onSkip} />
        </View>
      </View>
    );
  }

  if (step === 'sky') {
    return <SkyStep todayISO={todayISO} sky={draft.sky} onPick={(sky) => onDraftChange({ ...draft, sky })} onNext={onNext} />;
  }

  return (
    <>
      {draft.sky && <SkyPolaroid sky={draft.sky} tilted />}

      <Text style={[typography.prompt, styles.prompt]}>How do you feel today?</Text>
      {step === 'mood' ? (
        <>
          <Text style={[typography.body, styles.hint]}>
            Drag the icons below into the circles to capture your mood, or tap them. You can add up to {MAX_MOODS}.
          </Text>
          <MoodBoard
            moods={draft.mood}
            skyPhase={draft.sky?.phase}
            seed={date}
            onChange={(mood) => onDraftChange({ ...draft, mood })}
          />
          <View style={styles.footer}>
            <HandButton label="Next step" onPress={onNext} />
          </View>
        </>
      ) : (
        <>
          {draft.mood.length > 0 && <MoodRow moods={draft.mood} />}
          <Text style={[typography.prompt, styles.prompt]}>Write something about today:</Text>
          <Text style={[typography.body, styles.hint]}>Optional - write as much or as little as you want.</Text>
          <BottomSheetTextInput
            style={[typography.hand, styles.noteInput]}
            value={draft.notes}
            onChangeText={(notes) => onDraftChange({ ...draft, notes })}
            placeholder="Woke up feeling light and ready to go..."
            placeholderTextColor={colors.handInkFaint}
            multiline
            textAlignVertical="top"
          />
          <View style={styles.footer}>
            <HandButton label="Finish journaling" onPress={onFinish} />
          </View>
        </>
      )}
    </>
  );
}

interface SkyStepProps {
  todayISO: string;
  sky: JournalSky | undefined;
  onPick: (sky: JournalSky | undefined) => void;
  onNext: () => void;
}

function SkyStep({ todayISO, sky, onPick, onNext }: SkyStepProps) {
  const { width } = useWindowDimensions();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  // RootNavigator only shows Journal once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  // Same status as Home, so today's card matches the painting shown there.
  const todayStatus = getCycleStatus(settings, currentCycle, history);
  const choices = getSkyChoices(todayStatus).map(
    (choice): JournalSky & Pick<SkyChoice, 'isToday'> => ({
      ...choice,
      // Today's card shows the same painting as Home; the others their first variant.
      variant: choice.isToday ? getIllustrationVariantForDate(todayISO, choice.referenceDay) : 0,
    })
  );
  const cardWidth = (width - sizes.screenGutter * 2 - spacing.lg) / 2;
  const isPicked = (choice: JournalSky) => sky?.referenceDay === choice.referenceDay && sky.variant === choice.variant;

  return (
    <>
      <View style={styles.skySpot}>
        {sky ? (
          <SkyPolaroid key={`${sky.referenceDay}-${sky.variant}`} sky={sky} tilted animateIn />
        ) : (
          <View style={styles.skyFrame}>
            <Text style={[typography.label, styles.skyFrameText]}>Place your sky here</Text>
          </View>
        )}
      </View>

      <Text style={[typography.body, styles.hint]}>
        Each sky represents a phase of your cycle. Choose the one that feels right today - or pick freely.
      </Text>

      <View style={styles.skyGrid}>
        {choices.map(({ isToday, ...choice }) => {
          const picked = isPicked(choice);
          return (
            <Pressable
              key={choice.referenceDay}
              accessibilityRole="button"
              accessibilityLabel={`${isToday ? "Today's sky, " : ''}${skyCaption(choice)}`}
              accessibilityState={{ selected: picked }}
              onPress={() => onPick(picked ? undefined : choice)}
              style={picked && styles.pickedCard}
            >
              <SkyPolaroid sky={choice} width={cardWidth} />
            </Pressable>
          );
        })}
      </View>

      {sky && (
        <View style={styles.footer}>
          <HandButton label="Next step" onPress={onNext} />
        </View>
      )}
    </>
  );
}

function ReadPage({ log }: { log: DayLog }) {
  if (log.skipped) {
    return <Text style={[typography.hand, styles.pageNote]}>You let this page rest.</Text>;
  }
  return (
    <>
      {log.sky && <SkyPolaroid sky={log.sky} tilted />}
      {log.mood && log.mood.length > 0 && (
        <>
          <Text style={[typography.prompt, styles.prompt]}>How do you feel today?</Text>
          <MoodRow moods={log.mood} />
        </>
      )}
      {!!log.notes && (
        <>
          <Text style={[typography.prompt, styles.prompt]}>Write something about today:</Text>
          <Text style={typography.hand}>{log.notes}</Text>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm, flexGrow: 1 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', minHeight: sizes.paperLineGap },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  date: { textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xxl },
  prompt: { marginTop: spacing.section, marginBottom: spacing.md },
  hint: { color: colors.textTertiary, marginBottom: spacing.xl },
  centered: { textAlign: 'center' },
  // The opening page sits in the middle of the sheet, below the date.
  intro: { flex: 1, justifyContent: 'center', gap: spacing.md, paddingBottom: spacing.section * 2 },
  introActions: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.lg },
  pageNote: { textAlign: 'center', marginTop: spacing.section },
  skySpot: { alignItems: 'center', minHeight: sizes.skyFrame, justifyContent: 'center', marginBottom: spacing.section },
  skyFrame: {
    width: sizes.skyFrame,
    height: sizes.skyFrame,
    borderRadius: radii.sketch,
    borderWidth: sizes.sketchStroke,
    borderColor: colors.sketch,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skyFrameText: { color: colors.textPrimary, fontFamily: typography.prompt.fontFamily },
  skyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  pickedCard: { opacity: 0.4 },
  noteInput: { minHeight: sizes.paperLineGap * 4, padding: 0 },
  footer: { marginTop: 'auto', paddingTop: spacing.section, alignItems: 'center' },
});
