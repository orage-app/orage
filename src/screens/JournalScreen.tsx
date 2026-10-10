import { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import {
  BottomSheetFooterProps,
  BottomSheetScrollView,
  BottomSheetScrollViewMethods,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import ConfirmCard from '../components/journal/ConfirmCard';
import HandButton from '../components/journal/HandButton';
import { MoodBoard, MoodRow } from '../components/journal/MoodBubbles';
import PaperPage, { ScallopedPaper } from '../components/journal/PaperPage';
import SkyPolaroid, { skyCaption } from '../components/journal/SkyPolaroid';
import { Button, haptics, Reveal, SheetFooter, SheetHandle, SheetScreen } from '../components/ui';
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
} from '../domain/journal';
import { REMINDER_OFFER_COPY } from '../domain/reminders';
import { getDayPainting } from '../domain/skies';
import { DayLog, JournalSky } from '../domain/types';
import { ReminderOfferState, useReminderOffer } from '../hooks/useReminderOffer';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { colors, radii, sizes, spacing, typography } from '../theme';

type JournalRouteProp = RouteProp<RootStackParamList, 'Journal'>;

// gorhom's input keeps the sheet above the phone keyboard; on web its blur handler calls
// TextInput.State.currentlyFocusedInput, which react-native-web lacks, so web uses the plain one.
const NoteInput = Platform.OS === 'web' ? TextInput : BottomSheetTextInput;
// One step at a time; the last one shows the whole page as it will be saved.
const STEPS = ['intro', 'sky', 'mood', 'note', 'review'] as const;
type Step = (typeof STEPS)[number];
type Confirming = 'skip' | 'leave' | null;

const EMPTY_DRAFT: JournalDraft = { mood: [], notes: '' };

const CONFIRM_COPY: Record<Exclude<Confirming, null>, { message: string; confirmLabel: string }> = {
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
  const scroll = useRef<BottomSheetScrollViewMethods>(null);
  // Every step opens at the top of the page.
  const goToStep = (delta: number) => {
    setStep(STEPS[STEPS.indexOf(step) + delta]);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const [draft, setDraft] = useState<JournalDraft>(EMPTY_DRAFT);
  const [confirming, setConfirming] = useState<Confirming>(null);

  // Today without a page is written; every other open day already has one.
  const mode = log ? 'read' : 'write';
  const neighbours = getNeighbourJournalDays(getJournalDays(Object.keys(logsByDate), todayISO), date);
  const sheet = useRef<SheetHandle>(null);
  // Right after a written page is saved, the journal nudge is offered under it (once answered,
  // never again; closed unanswered, it comes back with the next written page).
  const [justWrote, setJustWrote] = useState(false);
  const journalOffer = useReminderOffer('journal');

  const save = (page: DayLog) => {
    setLog(page);
    setJustWrote(!page.skipped);
    haptics.success();
  };
  const confirm = () => {
    setConfirming(null);
    if (confirming === 'leave') sheet.current?.forceClose();
    else save(buildSkippedLog(date));
  };

  // "Next" on the steps (on the sky step once one is picked), "Save this page" on the review.
  const forward =
    step === 'review'
      ? { label: 'Save this page', onPress: () => save(buildDayLog(date, draft)) }
      : step === 'intro' || (step === 'sky' && !draft.sky)
        ? null
        : { label: 'Next', arrow: 'right' as const, onPress: () => goToStep(1) };

  // Pinned at the bottom above the nav bar, under the thumb: Back and the way forward while
  // writing (Close then sits top left), "Close" alone on the opening and read pages.
  const stepping = mode === 'write' && step !== 'intro';
  const [footerHeight, setFooterHeight] = useState(0);
  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <SheetFooter {...props}>
        <View style={styles.footerBar} onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}>
          {stepping ? (
            <View style={styles.stepRow}>
              <TextLink label="Back" arrow="left" onPress={() => goToStep(-1)} />
              {forward && <TextLink {...forward} forward />}
            </View>
          ) : (
            <HandButton label="Close" tone="quiet" onPress={() => sheet.current?.close()} />
          )}
        </View>
      </SheetFooter>
    ),
    // goToStep and forward are rebuilt each render; they only change with these.
    [stepping, step, draft, date]
  );

  return (
    // Nothing is saved until "Save this page", so leaving mid-page (Close, back, drag) asks first.
    <SheetScreen
      ref={sheet}
      snapPoints={['94%']}
      backgroundComponent={ScallopedPaper}
      handleTopInset={sizes.scallopDepth + spacing.sm}
      footerComponent={renderFooter}
      canClose={!(mode === 'write' && hasDraft(draft))}
      onBlockedClose={() => setConfirming('leave')}
    >
      <PaperPage>
        {/* The top row stays put while the page scrolls under it. */}
        <View style={styles.topBar}>
          {stepping ? (
            <View style={styles.navRow}>
              <TextLink label="Close" onPress={() => sheet.current?.close()} />
            </View>
          ) : (
            <DayNav {...neighbours} onChange={setDate} />
          )}
        </View>
        <BottomSheetScrollView
          ref={scroll}
          contentContainerStyle={[
            styles.content,
            // The footer sits above the nav bar, so the page clears both.
            { paddingBottom: footerHeight + insets.bottom + spacing.section },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[typography.cardTitle, styles.date]}>{formatLongDate(date)}</Text>

          {mode === 'write' && (
            // Keyed by step: each step fades in on its own page.
            <Reveal key={step} index={0} style={styles.step}>
              <WritePage
                date={date}
                step={step}
                draft={draft}
                todayISO={todayISO}
                onDraftChange={setDraft}
                onNext={() => goToStep(1)}
                onSkip={() => setConfirming('skip')}
              />
            </Reveal>
          )}
          {log && <ReadPage log={log} />}
          {justWrote && date === todayISO && journalOffer.visible && (
            <Reveal index={1}>
              <JournalOffer {...journalOffer} />
            </Reveal>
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
  forward?: boolean; // the way on through the page ("Next", "Save this page"), in the accent
  accessibilityLabel?: string;
  onPress: () => void;
}

function TextLink({ label, arrow, forward = false, accessibilityLabel, onPress }: TextLinkProps) {
  const color = forward ? colors.handAccent : colors.handInk;
  const icon = arrow && <Icon name={`arrow-${arrow}`} size={sizes.iconMd} color={color} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={styles.link}
    >
      {arrow === 'left' && icon}
      <Text style={[typography.handButton, { color }]}>{label}</Text>
      {arrow === 'right' && icon}
    </Pressable>
  );
}


interface DayNavProps {
  previous?: string;
  next?: string;
  onChange: (date: string) => void;
}

// "← June 9    June 11 →": jumps between pages that exist, up to today (nothing on the right).
function DayNav({ previous, next, onChange }: DayNavProps) {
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
        <View />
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
  onSkip: () => void;
}

function WritePage({ date, step, draft, todayISO, onDraftChange, onNext, onSkip }: WritePageProps) {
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
    return <SkyStep todayISO={todayISO} sky={draft.sky} onPick={(sky) => onDraftChange({ ...draft, sky })} />;
  }

  if (step === 'mood') {
    return (
      <>
        <Text style={[typography.prompt, styles.stepPrompt]}>How do you feel today?</Text>
        <Text style={[typography.body, styles.hint]}>Drag or tap up to {MAX_MOODS} moods into the circles.</Text>
        <MoodBoard
          moods={draft.mood}
          skyPhase={draft.sky?.phase}
          seed={date}
          onChange={(mood) => onDraftChange({ ...draft, mood })}
        />
      </>
    );
  }

  if (step === 'note') {
    return (
      <>
        <Text style={[typography.prompt, styles.stepPrompt]}>Write something about today:</Text>
        <Text style={[typography.body, styles.hint]}>Optional - write as much or as little as you want.</Text>
        <NoteInput
          style={[typography.hand, styles.noteInput]}
          value={draft.notes}
          onChangeText={(notes) => onDraftChange({ ...draft, notes })}
          placeholder="Woke up feeling light and ready to go..."
          placeholderTextColor={colors.handInkFaint}
          multiline
          textAlignVertical="top"
        />
      </>
    );
  }

  // The page as it will be saved: what's confirmed is exactly what opens later.
  return (
    <>
      <Text style={[typography.body, styles.hint, styles.centered]}>Here is your page. Once saved, it stays as it is.</Text>
      <ReadPage log={buildDayLog(date, draft)} />
    </>
  );
}

interface SkyStepProps {
  todayISO: string;
  sky: JournalSky | undefined;
  onPick: (sky: JournalSky | undefined) => void;
}

function SkyStep({ todayISO, sky, onPick }: SkyStepProps) {
  const { width } = useWindowDimensions();
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const lightRainToday = useLogStore((s) => s.lightRainDays.includes(todayISO));
  // RootNavigator only shows Journal once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  // Same status as Home, so today's card matches the painting shown there.
  const todayStatus = getCycleStatus(settings, currentCycle, history);
  const choices = getSkyChoices(todayStatus, getDayPainting(todayISO, todayStatus, lightRainToday));
  const cardWidth = (width - sizes.screenGutter * 2 - spacing.lg) / 2;
  const isPicked = (choice: JournalSky) => sky?.painting === choice.painting;

  return (
    <>
      <View style={styles.skySpot}>
        {sky ? (
          <SkyPolaroid key={sky.painting} sky={sky} tilted animateIn />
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
              key={choice.painting}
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
    </>
  );
}

function JournalOffer({ refused, turnOn, notNow, openSettings }: ReminderOfferState) {
  const { title, body } = refused ? REMINDER_OFFER_COPY.refused : REMINDER_OFFER_COPY.journal;
  return (
    <View style={styles.offer}>
      <Text style={[typography.bodyStrong, styles.centered]}>{title}</Text>
      <Text style={[typography.body, styles.offerBody, styles.centered]}>{body}</Text>
      {/* The app's own buttons: a settings question, not a step of the page. */}
      <View style={styles.offerActions}>
        <Button label={refused ? 'Open settings' : 'Turn on'} onPress={refused ? openSettings : turnOn} compact />
        <Button label="Not now" variant="link" onPress={notNow} />
      </View>
    </View>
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
  topBar: { paddingHorizontal: sizes.screenGutter, paddingTop: spacing.sm },
  content: { paddingHorizontal: sizes.screenGutter, flexGrow: 1 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', minHeight: sizes.paperLineGap },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  date: { textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xxl },
  prompt: { marginTop: spacing.section, marginBottom: spacing.md },
  hint: { color: colors.textTertiary, marginBottom: spacing.xl },
  centered: { textAlign: 'center' },
  // The opening page sits in the middle of the sheet, below the date.
  intro: { flex: 1, justifyContent: 'center', gap: spacing.md, paddingBottom: spacing.section * 2 },
  introActions: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.lg },
  offer: { marginTop: spacing.section * 2, gap: spacing.sm },
  offerBody: { color: colors.textTertiary },
  offerActions: { alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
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
  step: { flexGrow: 1 },
  stepPrompt: { marginBottom: spacing.md },
  footerBar: { alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.lg, backgroundColor: colors.paper },
  // Back on the left, the way forward on the right; as tall as the Close button, so the page never jumps.
  stepRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: sizes.screenGutter,
    minHeight: sizes.journalFooterRow,
  },
});
