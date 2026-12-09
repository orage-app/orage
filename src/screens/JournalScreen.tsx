import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import PaperPage, { NoteLines, ScallopedPaper, usePaperPage } from '../components/journal/PaperPage';
import SkyPolaroid, { skyCaption } from '../components/journal/SkyPolaroid';
import { haptics, Reveal, SheetFooter, SheetHandle, SheetScreen, SheetPageEnd, useSheetKeyboardHeight } from '../components/ui';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { formatFullMonthDay, formatLongDate, getTodayISO } from '../domain/dateMath';
import { getCycleStatus } from '../domain/cycleStatus';
import {
  buildDayLog,
  buildSkippedLog,
  canEditPage,
  draftFromPage,
  getJournalOpenDate,
  getPageRequest,
  hasUnsavedDraft,
  getJournalDays,
  getNeighbourJournalDays,
  getSkyChoices,
  withSavedSky,
  JournalDraft,
  MAX_MOODS,
  getPagePrompts,
  getJournalConfirmCopy,
  JournalConfirm,
  JournalStep,
  JOURNAL_STEPS,
  backAsksFirst,
} from '../domain/journal';
import { getDayPainting } from '../domain/skies';
import { DayLog, JournalSky } from '../domain/types';
import { useTodayISO } from '../hooks/useTodayISO';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { usePrefsStore } from '../store/prefsStore';
import {
  colors,
  FONT_METRICS,
  getBaselineNudge,
  getOffsetToNearestRule,
  getRuleLine,
  getSpaceToRule,
  opacities,
  radii,
  sizes,
  spacing,
  typography,
} from '../theme';
import { t } from '../i18n';

type JournalRouteProp = RouteProp<RootStackParamList, 'Journal'>;

// gorhom's input keeps the sheet above the phone keyboard; on web its blur handler calls
// TextInput.State.currentlyFocusedInput, which react-native-web lacks, so web uses the plain one.
// Typed as React Native's own: gorhom's wraps it with the same props and focus / blur.
const NoteInput = (Platform.OS === 'web' ? TextInput : BottomSheetTextInput) as typeof TextInput;
// The room under the date, before the page: a step's title moves up into it (StepHeading).
const TOP_BAR_SPACE = spacing.xxl;
const NOTE_MIN_HEIGHT = sizes.paperLineGap * 4;
type Confirming = JournalConfirm | null;

const EMPTY_DRAFT: JournalDraft = { mood: [], notes: '' };

export default function JournalScreen() {
  const route = useRoute<JournalRouteProp>();
  const todayISO = useTodayISO();
  const logsByDate = useLogStore((s) => s.logsByDate);
  const setLog = useLogStore((s) => s.setLog);
  // Only today and past pages open; anything else falls back to today. A date asked while open
  // (a journal reminder tapped over a past page) turns to that page.
  const [date, setDate] = useState(() => getJournalOpenDate(route.params?.date, todayISO, logsByDate));
  // The day the journal landed on this page: the flow through it stays on the page's own day, so a
  // page opened as today keeps asking in the present past midnight, while a page opened as past
  // still looks back (pain test MIN-3).
  const [anchorDay, setAnchorDay] = useState(todayISO);
  const log = logsByDate[date];

  const [step, setStep] = useState<JournalStep>('intro');
  const scroll = useRef<BottomSheetScrollViewMethods>(null);
  // Every step opens at the top of the page.
  const goToStep = (delta: number) => {
    setStep(JOURNAL_STEPS[JOURNAL_STEPS.indexOf(step) + delta]);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const [draft, setDraft] = useState<JournalDraft>(EMPTY_DRAFT);
  const [draftDate, setDraftDate] = useState<string>();
  const changeDraft = (next: JournalDraft) => {
    setDraft(next);
    setDraftDate(date);
  };
  const [confirming, setConfirming] = useState<Confirming>(null);
  // Changing today's saved page (T14): its steps open filled with what's saved, and the page
  // stays as saved until "Save this page".
  const [editing, setEditing] = useState(false);

  // Every page turned to (a day arrow, a journal reminder tapped over the journal) opens on its
  // first step with an empty draft: a page saved then left by an arrow kept its review step and
  // draft, so the next empty page offered to save the old page onto it (TEST_FINDINGS E42).
  const openPage = (day: string, today: string) => {
    setDate(day);
    setAnchorDay(today);
    setStep('intro');
    setEditing(false);
    setDraft(EMPTY_DRAFT);
    setDraftDate(undefined);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const startEditing = (page: DayLog) => {
    setEditing(true);
    setDraft(draftFromPage(page));
    setDraftDate(date);
    setStep('sky');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  // Back to the page as saved, changes dropped.
  const stopEditing = () => {
    setEditing(false);
    setDraft(EMPTY_DRAFT);
    setDraftDate(undefined);
    setStep('intro');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const turnTo = (day: string) => openPage(day, todayISO);
  // A page asked for while open opens the same way; one that would drop an unsaved draft asks
  // first (getPageRequest, TEST_FINDINGS E41).
  const [askedPage, setAskedPage] = useState<{ date: string; todayISO: string }>();
  const firstParams = useRef(route.params);
  useEffect(() => {
    if (route.params === firstParams.current) return;
    // The clock's day: after a night in the background the shared today catches up only after
    // the tap's request has landed.
    const today = getTodayISO();
    const request = getPageRequest(route.params?.date, date, draft, draftDate, today, logsByDate);
    if (request.kind === 'turn') openPage(request.date, today);
    else if (request.kind === 'ask') {
      setAskedPage({ date: request.date, todayISO: today });
      setConfirming('turn');
    }
    // Only a new request turns the page, not a new day, a saved page or a keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params]);

  // Today without a page is written; every other open day already has one, read unless today's
  // is being changed.
  const mode = log && !editing ? 'read' : 'write';
  const neighbours = useMemo(
    () => getNeighbourJournalDays(getJournalDays(Object.keys(logsByDate), todayISO), date),
    [logsByDate, todayISO, date]
  );
  const sheet = useRef<SheetHandle>(null);
  // A written page saved: once the journal closes, the journal nudge is offered (JournalOfferSheet).
  const wrote = useRef(false);
  const setJournalOfferDue = usePrefsStore((s) => s.setJournalOfferDue);
  useEffect(
    () => () => {
      if (wrote.current) setJournalOfferDue(true);
    },
    [setJournalOfferDue]
  );

  const save = (page: DayLog) => {
    setLog(page);
    wrote.current = !page.skipped;
    setEditing(false);
    haptics.success();
  };
  const back = () => {
    if (backAsksFirst(step, draft, editing ? log : undefined)) setConfirming('back');
    else if (editing && step === 'sky') stopEditing();
    else goToStep(-1);
  };
  const confirm = () => {
    setConfirming(null);
    if (confirming === 'leave') sheet.current?.forceClose();
    else if (confirming === 'turn') {
      if (askedPage) openPage(askedPage.date, askedPage.todayISO);
    }
    else if (confirming === 'back' && editing) stopEditing();
    else if (confirming === 'back') {
      setDraft(EMPTY_DRAFT);
      setDraftDate(undefined);
      goToStep(-1);
    } else save(buildSkippedLog(date));
  };

  // "Next" on the steps (on the sky step once one is picked), "Save this page" on the review.
  const forward =
    step === 'review'
      ? { label: t('journal.savePage'), onPress: () => save(buildDayLog(date, draft)) }
      : step === 'intro' || (step === 'sky' && !draft.sky)
        ? null
        : { label: t('journal.next'), arrow: 'right' as const, onPress: () => goToStep(1) };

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
              <TextLink label={t('common.back')} arrow="left" onPress={back} />
              {forward && <TextLink {...forward} forward />}
            </View>
          ) : (
            <HandButton label={t('common.close')} tone="quiet" onPress={() => sheet.current?.close()} />
          )}
        </View>
      </SheetFooter>
    ),
    // back and forward are rebuilt each render; they only change with these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stepping, step, draft, date, editing, log]
  );

  // Leaving a draft for an asked page names the draft's own day.
  const confirmCopy =
    confirming && getJournalConfirmCopy(confirming, askedPage && { date, todayISO: askedPage.todayISO }, editing);

  const linkLine = useRuleLine('handButton');
  const dateLine = useRuleLine('cardTitle');

  return (
    // Nothing is saved until "Save this page", so leaving mid-page (Close, back, drag) asks first.
    <SheetScreen
      ref={sheet}
      snapPoints={['94%']}
      backgroundComponent={ScallopedPaper}
      handleTopInset={sizes.scallopDepth + spacing.sm}
      footerComponent={renderFooter}
      canClose={!hasUnsavedDraft(draft, draftDate, logsByDate)}
      onBlockedClose={() => setConfirming('leave')}
      contentDrags={!(mode === 'write' && step === 'note')}
    >
      <PaperPage>
        {/* The top row and the date stay put while the page scrolls under them: scrolled with the
            page, the date was sliced under the Close row (TEST_FINDINGS E3). */}
        {/* The row and the date sit on the paper's first two rules (v1.0.0 A1). */}
        <View style={styles.topBar}>
          {stepping ? (
            <View style={[styles.navRow, { height: linkLine.line }]}>
              <TextLink label={t('common.close')} onRule onPress={() => sheet.current?.close()} />
            </View>
          ) : (
            <DayNav {...neighbours} onChange={turnTo} />
          )}
          <Text style={[typography.cardTitle, styles.date, { lineHeight: dateLine.lineHeight, top: dateLine.top }]}>
            {formatLongDate(date)}
          </Text>
        </View>
        <BottomSheetScrollView
          ref={scroll}
          contentContainerStyle={[styles.content, { paddingBottom: spacing.section }]}
          keyboardShouldPersistTaps="handled"
        >
          {mode === 'write' && (
            // Keyed by step: each step fades in on its own page.
            <Reveal key={step} index={0} style={styles.step}>
              <WritePage
                date={date}
                step={step}
                draft={draft}
                savedSky={editing ? log?.sky : undefined}
                anchorDay={anchorDay}
                onDraftChange={changeDraft}
                onNext={() => goToStep(1)}
                onSkip={() => setConfirming('skip')}
                footerHeight={footerHeight}
              />
            </Reveal>
          )}
          {mode === 'read' && log && <ReadPage log={log} anchorDay={anchorDay} />}
          {mode === 'read' && canEditPage(date, todayISO, log) && (
            <View style={styles.changePage}>
              <HandButton
                label={log?.skipped ? t('journal.writeAfterAll') : t('journal.changePage')}
                tone="quiet"
                onPress={() => log && startEditing(log)}
              />
            </View>
          )}
        </BottomSheetScrollView>
        {/* The page ends above the footer and the keyboard: a long note kept the line being
            written under them, since the page only follows the cursor within its own frame
            (tester feedback T3). */}
        <SheetPageEnd footerHeight={footerHeight} />

        <ConfirmCard
          visible={confirming !== null}
          message={confirmCopy?.message ?? ''}
          confirmLabel={confirmCopy?.confirmLabel ?? ''}
          cancelLabel={confirmCopy?.cancelLabel ?? ''}
          onConfirm={confirm}
          onCancel={() => setConfirming(null)}
        />
      </PaperPage>
    </SheetScreen>
  );
}

// A top bar text on the paper's still rules, at the phone's font size.
function useRuleLine(role: 'handButton' | 'cardTitle') {
  const { fontScale } = useWindowDimensions();
  const { fontFamily, fontSize } = typography[role];
  return getRuleLine(fontFamily!, fontSize!, fontScale, sizes.paperLineGap);
}

interface TextLinkProps {
  label: string;
  arrow?: 'left' | 'right';
  onRule?: boolean; // in the top bar, on the paper's first rule (not in the footer)
  forward?: boolean; // the way on through the page ("Next", "Save this page"), in the accent
  accessibilityLabel?: string;
  onPress: () => void;
}

function TextLink({ label, arrow, onRule = false, forward = false, accessibilityLabel, onPress }: TextLinkProps) {
  const ruleLine = useRuleLine('handButton');
  const color = forward ? colors.handAccent : colors.handInk;
  const icon = arrow && <Icon name={`arrow-${arrow}`} size={sizes.iconMd} color={color} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={spacing.sm}
      // On the rule the whole link moves down, its arrow with it.
      style={[styles.link, onRule && { top: ruleLine.top }]}
    >
      {arrow === 'left' && icon}
      <Text style={[typography.handButton, onRule && { lineHeight: ruleLine.lineHeight }, { color }]}>{label}</Text>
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
  const { line } = useRuleLine('handButton');
  return (
    <View style={[styles.navRow, { height: line }]}>
      {previous ? (
        <TextLink
          label={formatFullMonthDay(previous)}
          arrow="left"
          onRule
          accessibilityLabel={t('journal.previousPage', { date: formatFullMonthDay(previous) })}
          onPress={() => onChange(previous)}
        />
      ) : (
        <View />
      )}
      {next ? (
        <TextLink
          label={formatFullMonthDay(next)}
          arrow="right"
          onRule
          accessibilityLabel={t('journal.nextPage', { date: formatFullMonthDay(next) })}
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
  step: JournalStep;
  draft: JournalDraft;
  savedSky?: JournalSky; // changing a saved page: its sky stays on offer
  anchorDay: string; // the day this flow is anchored to (see JournalScreen)
  onDraftChange: (draft: JournalDraft) => void;
  onNext: () => void;
  onSkip: () => void;
  footerHeight: number; // the note's box ends above it
}

function WritePage({ date, step, draft, savedSky, anchorDay, onDraftChange, onNext, onSkip, footerHeight }: WritePageProps) {
  if (step === 'intro') {
    return (
      <View style={styles.intro}>
        <IntroHeading />
        <View style={styles.introActions}>
          <HandButton label={t('journal.start')} onPress={onNext} />
          <HandButton label={t('journal.skip')} tone="quiet" onPress={onSkip} />
        </View>
      </View>
    );
  }

  if (step === 'sky') {
    return (
      <SkyStep date={date} sky={draft.sky} savedSky={savedSky} onPick={(sky) => onDraftChange({ ...draft, sky })} />
    );
  }

  if (step === 'mood') {
    return (
      <>
        <StepHeading prompt={t('journal.moodPrompt')} hint={t('journal.moodHint', { count: MAX_MOODS })} />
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
      <NoteStep notes={draft.notes} onChange={(notes) => onDraftChange({ ...draft, notes })} footerHeight={footerHeight} />
    );
  }

  // The page as it will be saved: what's confirmed is exactly what opens later.
  return (
    <>
      <Text style={[typography.body, styles.hint, styles.centered]}>{t('journal.review')}</Text>
      <ReadPage log={buildDayLog(date, draft)} anchorDay={anchorDay} />
    </>
  );
}

// A step's title and grey hint, at the top of the page: the title on the rule under the date's,
// the hint's first line on the next one (v1.0.0 A1, user, 2026-12-08). The hint keeps its own
// line spacing, so a second line falls between two rules. The page below starts where it did.
function StepHeading({ prompt, hint }: { prompt: string; hint: string }) {
  const { fontScale } = useWindowDimensions();
  const title = getRuleLine(typography.prompt.fontFamily!, typography.prompt.fontSize!, fontScale, sizes.paperLineGap);
  const { line: hintLine, nudge: hintNudge } = useHintLine();
  return (
    <>
      <Text
        style={[
          typography.prompt,
          // Up into the room under the date, so the title's line box spans the next rule.
          { lineHeight: title.lineHeight, top: title.top, marginTop: -TOP_BAR_SPACE },
        ]}
      >
        {prompt}
      </Text>
      <Text style={[typography.body, styles.hint, { marginTop: sizes.paperLineGap - hintLine, top: hintNudge }]}>{hint}</Text>
    </>
  );
}

// The opening page's title and grey line, in the middle of the page but on its rules, as on the
// steps (user, 2026-12-08): the title on a rule, the line's first baseline on the next one. Only
// the drawn block moves (`top`, at most half a rule), so the buttons below stay where they were.
function IntroHeading() {
  const { fontScale } = useWindowDimensions();
  const title = getRuleLine(typography.prompt.fontFamily!, typography.prompt.fontSize!, fontScale, sizes.paperLineGap);
  const { line: hintLine, nudge: hintNudge } = useHintLine();
  const page = usePaperPage();
  const block = useRef<View>(null);
  const [shift, setShift] = useState(0);
  const applied = useRef(0);
  // From where the block lies without the shift (measureLayout leaves out the step's fade-in slide).
  const place = () => {
    if (!block.current || !page?.current) return;
    block.current.measureLayout(
      page.current,
      (_x, y) => {
        const next = getOffsetToNearestRule(y - applied.current, sizes.paperLineGap);
        if (Math.abs(next - applied.current) < 0.5) return;
        applied.current = next;
        setShift(next);
      },
      () => undefined
    );
  };
  return (
    <View ref={block} style={{ top: shift }} onLayout={place}>
      <Text style={[typography.prompt, styles.centered, { lineHeight: title.lineHeight, top: title.top }]}>
        {t('journal.moodPrompt')}
      </Text>
      <Text
        style={[
          typography.body,
          styles.hint,
          styles.centered,
          { marginTop: sizes.paperLineGap - hintLine, top: hintNudge },
        ]}
      >
        {t('journal.intro')}
      </Text>
    </View>
  );
}

// A grey hint's first line on a rule: its line (React Native grows the line height with the font
// size) and how far its baseline moves down onto the line's bottom.
function useHintLine() {
  const { fontScale } = useWindowDimensions();
  const line = typography.body.lineHeight! * fontScale;
  return { line, nudge: getBaselineNudge(typography.body.fontFamily!, typography.body.fontSize! * fontScale, line) };
}

// The note box's height: from its top (on screen, the step opened at the page's top) down to the
// footer, above the keyboard while it's open (keyboardHeight: whatever sits under the footer),
// a little air above it (the footer has its own), never under four ruled lines.
export function getNoteBoxHeight({
  windowHeight,
  top,
  keyboardHeight,
  footerHeight,
}: {
  windowHeight: number;
  top: number | null; // not measured yet
  keyboardHeight: number;
  footerHeight: number;
}): number {
  'worklet';
  if (top === null) return NOTE_MIN_HEIGHT;
  return Math.max(NOTE_MIN_HEIGHT, Math.floor(windowHeight - top - keyboardHeight - footerHeight - spacing.md));
}

// The note box cut to whole lines, plus room under the last rule for that line's tails (g, p, y):
// ending right on the rule sliced them off (`tails`, getHandTails). Never under four lines, never
// past `room`.
export function getNoteBoxLines(room: number, lineGap: number, tails: number): number {
  'worklet';
  const lines = Math.max(NOTE_MIN_HEIGHT / sizes.paperLineGap, Math.floor((room - tails) / lineGap));
  return lines * lineGap + tails;
}

// The handwriting's descent below its baseline, and a little air: less than the gap up to the next
// line's tallest letters, so no sliver of it shows at the box's bottom edge.
export function getHandTails(fontSize: number): number {
  const font = FONT_METRICS[typography.hand.fontFamily!];
  return Math.ceil((font.descender / font.unitsPerEm) * fontSize) + spacing.xs;
}

// An empty box on Android drew a short cursor above the rule: React Native sets the line height on
// the text, and an empty box has none, so Android sized the cursor from the font alone (user,
// 2026-12-09; the same reason the placeholder is ours). Empty, the box holds one zero-width space,
// so its one line has the line height; it never leaves the box (the note stays '').
const EMPTY_LINE = '\u200B';
export function toNoteBoxText(notes: string, os: string = Platform.OS): string {
  return notes === '' && os === 'android' ? EMPTY_LINE : notes;
}
export function fromNoteBoxText(text: string): string {
  return text.split(EMPTY_LINE).join('');
}

// How far the note has scrolled inside its box: React Native gives `contentOffset`; on web the
// event is the text area's own, which has `scrollTop` instead.
export function getNoteScroll(event: object): number {
  const { contentOffset, target } = event as { contentOffset?: { y?: number }; target?: { scrollTop?: number } };
  return contentOffset?.y ?? target?.scrollTop ?? 0;
}

// A long note scrolls inside its own box (tester feedback T3). On Android a touch that lands on a
// text box stays the box's: it never hands it to the page's scroll, so the box can't just grow
// with its text. It fills the room down to the footer (above the keyboard while it's open) and
// scrolls its text itself, keyboard open or closed, like a messaging app. A tap puts the cursor
// where it lands; the box follows the cursor while typing.
// The note's text sits on the paper's rules (v1.0.0 A1): the box starts on one of the page's rules,
// writes one line per rule with each baseline moved onto it, and draws its own rules, which follow
// the text as a long note scrolls inside it.
function NoteStep({ notes, onChange, footerHeight }: { notes: string; onChange: (notes: string) => void; footerHeight: number }) {
  const { height: windowHeight, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useSheetKeyboardHeight();
  const [top, setTop] = useState<number | null>(null);
  const [toRule, setToRule] = useState(0);
  const [scrolled, setScrolled] = useState(0);
  const box = useRef<TextInput>(null);
  const page = usePaperPage();
  // React Native grows the line height with the phone's font size: the box's rules follow it
  // (the same as the page's at the usual size).
  const lineGap = sizes.paperLineGap * fontScale;
  const nudge = getBaselineNudge(typography.hand.fontFamily!, typography.hand.fontSize! * fontScale, lineGap);
  const tails = getHandTails(typography.hand.fontSize! * fontScale);
  const boxTop = top === null ? null : top + toRule;
  // The box follows the keyboard frame by frame, from the same value as the page's end and footer:
  // sized from the keyboard's shown / hidden events, it grew back at once while the page was still
  // short above the closing keyboard, and Android scrolled the page to show it, so the whole step
  // jumped up for a frame (user's video, 2026-12-09). The keyboard covers the nav bar's strip;
  // closed, the footer sits above that strip.
  const boxHeight = useAnimatedStyle(() => {
    const below = Math.max(insets.bottom, keyboard?.value ?? 0);
    const room = getNoteBoxHeight({ windowHeight, top: boxTop, keyboardHeight: below, footerHeight });
    return { height: getNoteBoxLines(room, lineGap, tails) };
  });
  return (
    <>
      <StepHeading prompt={t('journal.notePrompt')} hint={t('journal.noteHint')} />
      <Animated.View style={[styles.noteBox, { marginTop: toRule }, boxHeight]}>
        <NoteLines gap={lineGap} scrolled={scrolled} />
        <NoteInput
          ref={box}
          // One line per rule; the padding puts the first baseline on the box's first rule.
          // It fills the box, whose height follows the keyboard.
          style={[typography.hand, styles.noteInput, { lineHeight: sizes.paperLineGap, paddingTop: nudge }]}
          value={toNoteBoxText(notes)}
          onChangeText={(text) => onChange(fromNoteBoxText(text))}
          onScroll={(e) => setScrolled(getNoteScroll(e.nativeEvent))}
          // Measured once, as the step opens at the page's top: the box's height must not follow
          // the page's scroll. Its place on the page (without the step's fade-in slide, which
          // measureLayout leaves out) gives the room down to the page's next rule.
          onLayout={() => {
            if (top !== null) return;
            box.current?.measureInWindow((_x, y) => setTop(y));
            if (box.current && page?.current) {
              box.current.measureLayout(
                page.current,
                (_x, y) => setToRule(getSpaceToRule(y, 0, sizes.paperLineGap)),
                () => undefined
              );
            }
          }}
          // Our own placeholder below: Android draws `placeholder` without the line height, so its
          // first letter sat off the rule and dropped as writing began.
          accessibilityHint={t('journal.notePlaceholder')}
          {...colors.handTextInput}
          multiline
          scrollEnabled
          textAlignVertical="top"
        />
        {notes === '' && (
          <Text
            style={[typography.hand, styles.notePlaceholder, { lineHeight: sizes.paperLineGap, top: nudge }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {t('journal.notePlaceholder')}
          </Text>
        )}
      </Animated.View>
    </>
  );
}

interface SkyStepProps {
  date: string; // the page's own day, not the live today: an open flow keeps its day (MIN-3)
  sky: JournalSky | undefined;
  savedSky?: JournalSky;
  onPick: (sky: JournalSky | undefined) => void;
}

function SkyStep({ date, sky, savedSky, onPick }: SkyStepProps) {
  const { width } = useWindowDimensions();
  // The hint's first line on the nearest rule (v1.0.0 A1, user, 2026-12-08), from where the sky's
  // spot ends on the page (measureLayout leaves out the step's fade-in slide). The spot keeps its
  // height when a sky is picked (the polaroid fits the empty frame), so the hint never jumps.
  const page = usePaperPage();
  const spot = useRef<View>(null);
  const hintLine = useHintLine();
  const [toRule, setToRule] = useState(0);
  const placeHint = () => {
    if (!spot.current || !page?.current) return;
    spot.current.measureLayout(
      page.current,
      (_x, y, _w, h) => setToRule(getOffsetToNearestRule(y + h + spacing.section + hintLine.line, sizes.paperLineGap)),
      () => undefined
    );
  };
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  const lightRainThatDay = useLogStore((s) => s.lightRainDays.includes(date));
  // RootNavigator only shows Journal once onboarding has set settings + a current cycle.
  if (!settings || !currentCycle) return null;

  // Same status as Home on that day, so the page's card matches the painting Home showed then.
  const dayStatus = getCycleStatus(settings, currentCycle, history, date);
  const choices = withSavedSky(getSkyChoices(dayStatus, getDayPainting(date, dayStatus, lightRainThatDay)), savedSky);
  const cardWidth = (width - sizes.screenGutter * 2 - spacing.lg) / 2;
  const isPicked = (choice: JournalSky) => sky?.painting === choice.painting;

  return (
    <>
      <View ref={spot} style={styles.skySpot} onLayout={placeHint}>
        {sky ? (
          <SkyPolaroid key={sky.painting} sky={sky} tilted animateIn />
        ) : (
          <View style={styles.skyFrame}>
            <Text style={[typography.label, styles.skyFrameText]}>{t('journal.placeSky')}</Text>
          </View>
        )}
      </View>

      <Text style={[typography.body, styles.hint, { marginTop: toRule, top: hintLine.nudge }]}>{t('journal.skyHint')}</Text>

      <View style={styles.skyGrid}>
        {choices.map(({ isToday, ...choice }) => {
          const picked = isPicked(choice);
          return (
            <Pressable
              key={choice.painting}
              accessibilityRole="button"
              accessibilityLabel={isToday ? t('journal.todaysSky', { sky: skyCaption(choice) }) : skyCaption(choice)}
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

function ReadPage({ log, anchorDay }: { log: DayLog; anchorDay: string }) {
  const prompts = getPagePrompts(log.date, anchorDay);
  if (log.skipped) {
    return <Text style={[typography.hand, styles.pageNote]}>{t('journal.rested')}</Text>;
  }
  return (
    <>
      {log.sky && <SkyPolaroid sky={log.sky} tilted />}
      {log.mood && log.mood.length > 0 && (
        <>
          <Text style={[typography.prompt, styles.prompt]}>{prompts.mood}</Text>
          <MoodRow moods={log.mood} />
        </>
      )}
      {!!log.notes && (
        <>
          <Text style={[typography.prompt, styles.prompt]}>{prompts.note}</Text>
          <Text style={typography.hand}>{log.notes}</Text>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: sizes.screenGutter },
  content: { paddingHorizontal: sizes.screenGutter, flexGrow: 1 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // `top` moves only the drawn text: the page below starts where it did (within 2).
  date: { textAlign: 'center', position: 'relative', marginBottom: TOP_BAR_SPACE },
  prompt: { marginTop: spacing.section, marginBottom: spacing.md },
  hint: { color: colors.textTertiary, marginBottom: spacing.xl, position: 'relative' },
  centered: { textAlign: 'center' },
  // The opening page sits in the middle of the sheet, below the date.
  intro: { flex: 1, justifyContent: 'center', gap: spacing.md, paddingBottom: spacing.section * 2 },
  introActions: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.lg },
  pageNote: { textAlign: 'center', marginTop: spacing.section },
  changePage: { alignItems: 'center', marginTop: spacing.section },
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
  pickedCard: { opacity: opacities.disabled },
  // Opaque, so the page's still rules don't show through the box's moving ones, and as wide as the
  // page (the text keeps its margins), so no still rule shows beside a moving one at its edges.
  noteBox: { backgroundColor: colors.paper, marginHorizontal: -sizes.screenGutter, paddingHorizontal: sizes.screenGutter },
  noteInput: { padding: 0, flex: 1 },
  // Lets a tap through to the box under it (on web it caught the click, so the box never focused).
  // In line with the text: the box reaches into the page's margins.
  notePlaceholder: {
    position: 'absolute',
    left: sizes.screenGutter,
    right: sizes.screenGutter,
    color: colors.handInkFaint,
    pointerEvents: 'none',
  },
  step: { flexGrow: 1 },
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
