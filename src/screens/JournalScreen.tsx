import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ConfirmCard from '../components/journal/ConfirmCard';
import HandButton from '../components/journal/HandButton';
import { MoodCluster, MoodRow, MoodSlots } from '../components/journal/MoodBubbles';
import PaperPage from '../components/journal/PaperPage';
import SkyPolaroid from '../components/journal/SkyPolaroid';
import { addDays, formatFullMonthDay, formatLongDate, toISODate } from '../domain/dateMath';
import { getCycleStatus } from '../domain/cycleStatus';
import {
  buildDayLog,
  buildSkippedLog,
  getJournalMode,
  getSkyChoices,
  JournalDraft,
  MAX_MOODS,
  SkyChoice,
  toggleMood,
} from '../domain/journal';
import { DayLog, JournalSky } from '../domain/types';
import { getIllustrationVariantForDate } from '../illustrations';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useCycleStore } from '../store/cycleStore';
import { useLogStore } from '../store/logStore';
import { colors, radii, sizes, spacing, typography } from '../theme';

type JournalRouteProp = RouteProp<RootStackParamList, 'Journal'>;
type Step = 'sky' | 'mood' | 'note';
type Confirming = 'save' | 'skip' | null;

const EMPTY_DRAFT: JournalDraft = { mood: [], notes: '' };

export default function JournalScreen() {
  const route = useRoute<JournalRouteProp>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const todayISO = toISODate(new Date());
  const [date, setDate] = useState(route.params?.date ?? todayISO);
  const log = useLogStore((s) => s.logsByDate[date]);
  const setLog = useLogStore((s) => s.setLog);

  const [step, setStep] = useState<Step>('sky');
  const [draft, setDraft] = useState<JournalDraft>(EMPTY_DRAFT);
  const [confirming, setConfirming] = useState<Confirming>(null);

  const mode = getJournalMode(date, todayISO, log);
  const close = () => navigation.goBack();

  const confirm = () => {
    setLog(confirming === 'skip' ? buildSkippedLog(date) : buildDayLog(date, draft));
    setConfirming(null);
  };

  return (
    <PaperPage>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.section },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {mode === 'write' ? (
          step !== 'sky' && <BackLink onPress={() => setStep(step === 'note' ? 'mood' : 'sky')} />
        ) : (
          <DayNav date={date} todayISO={todayISO} onChange={setDate} />
        )}

        <Text style={[typography.cardTitle, styles.date]}>{formatLongDate(date)}</Text>

        {mode === 'write' && (
          <WritePage
            step={step}
            draft={draft}
            todayISO={todayISO}
            onDraftChange={setDraft}
            onNext={() => setStep(step === 'sky' ? 'mood' : 'note')}
            onFinish={() => setConfirming('save')}
            onSkip={() => setConfirming('skip')}
          />
        )}
        {mode === 'read' && log && <ReadPage log={log} />}
        {mode === 'empty' && <Text style={[typography.hand, styles.pageNote]}>Nothing was written on this page.</Text>}
        {mode === 'future' && <Text style={[typography.hand, styles.pageNote]}>This page hasn't come yet.</Text>}

        {mode !== 'write' && (
          <View style={styles.footer}>
            <HandButton label="Close" tone="quiet" onPress={close} />
          </View>
        )}
      </ScrollView>

      <ConfirmCard
        visible={confirming !== null}
        message={confirming === 'skip' ? "Let today's page rest?" : 'Save this page for today?'}
        confirmLabel={confirming === 'skip' ? 'Let it rest' : 'Save'}
        onConfirm={confirm}
        onCancel={() => setConfirming(null)}
      />
    </PaperPage>
  );
}

function BackLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.navRow} hitSlop={spacing.sm}>
      <Text style={typography.handButton}>← Back</Text>
    </Pressable>
  );
}

// "← June 9    June 11 →", no further than today.
function DayNav({ date, todayISO, onChange }: { date: string; todayISO: string; onChange: (date: string) => void }) {
  const previous = addDays(date, -1);
  const next = addDays(date, 1);
  return (
    <View style={styles.navRow}>
      <Pressable accessibilityRole="button" onPress={() => onChange(previous)} hitSlop={spacing.sm}>
        <Text style={typography.handButton}>← {formatFullMonthDay(previous)}</Text>
      </Pressable>
      {next <= todayISO && (
        <Pressable accessibilityRole="button" onPress={() => onChange(next)} hitSlop={spacing.sm}>
          <Text style={typography.handButton}>{formatFullMonthDay(next)} →</Text>
        </Pressable>
      )}
    </View>
  );
}

interface WritePageProps {
  step: Step;
  draft: JournalDraft;
  todayISO: string;
  onDraftChange: (draft: JournalDraft) => void;
  onNext: () => void;
  onFinish: () => void;
  onSkip: () => void;
}

function WritePage({ step, draft, todayISO, onDraftChange, onNext, onFinish, onSkip }: WritePageProps) {
  if (step === 'sky') {
    return (
      <SkyStep
        todayISO={todayISO}
        sky={draft.sky}
        onPick={(sky) => onDraftChange({ ...draft, sky })}
        onNext={onNext}
        onSkip={onSkip}
      />
    );
  }

  return (
    <>
      {draft.sky && <SkyPolaroid sky={draft.sky} tilted />}

      <Text style={[typography.prompt, styles.prompt]}>How do you feel today?</Text>
      {step === 'mood' ? (
        <>
          <Text style={[typography.body, styles.hint]}>
            Tap the icons below to capture your mood. You can add up to {MAX_MOODS}.
          </Text>
          <MoodSlots moods={draft.mood} onRemove={(id) => onDraftChange({ ...draft, mood: toggleMood(draft.mood, id) })} />
          <MoodCluster moods={draft.mood} onToggle={(id) => onDraftChange({ ...draft, mood: toggleMood(draft.mood, id) })} />
          <View style={styles.footer}>
            <HandButton label="Next step" onPress={onNext} />
          </View>
        </>
      ) : (
        <>
          {draft.mood.length > 0 && <MoodRow moods={draft.mood} />}
          <Text style={[typography.prompt, styles.prompt]}>Write something about today:</Text>
          <Text style={[typography.body, styles.hint]}>Optional - write as much or as little as you want.</Text>
          <TextInput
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
  onSkip: () => void;
}

function SkyStep({ todayISO, sky, onPick, onNext, onSkip }: SkyStepProps) {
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
          <SkyPolaroid sky={sky} tilted />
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
              accessibilityState={{ selected: picked }}
              onPress={() => onPick(picked ? undefined : choice)}
              style={picked && styles.pickedCard}
            >
              <SkyPolaroid sky={choice} width={cardWidth} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footer}>
        {sky ? (
          <HandButton label="Next step" onPress={onNext} />
        ) : (
          <HandButton label="I don't feel journaling today" tone="quiet" onPress={onSkip} />
        )}
      </View>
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
  content: { paddingHorizontal: sizes.screenGutter, flexGrow: 1 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', minHeight: sizes.paperLineGap },
  date: { textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xxl },
  prompt: { marginTop: spacing.section, marginBottom: spacing.md },
  hint: { color: colors.textTertiary, marginBottom: spacing.xl },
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
