import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addDays, toISODate } from '../../domain/dateMath';
import { deriveInitialPeriodEndDate } from '../../domain/onboarding';
import { useCycleStore } from '../../store/cycleStore';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TOTAL_STEPS = 3;
const DEFAULT_PERIOD_LENGTH = 5;
const DEFAULT_CYCLE_LENGTH = 28;

// Rough, not exact — a best-guess anchor is far better for the weather forecast than no
// anchor at all. The user can always correct it later once a real storm is confirmed.
const APPROX_START_OPTIONS = [
  { label: 'Today', daysAgo: 0 },
  { label: 'A few days ago', daysAgo: 3 },
  { label: 'About a week ago', daysAgo: 7 },
  { label: 'About two weeks ago', daysAgo: 14 },
  { label: 'More than two weeks ago', daysAgo: 21 },
];

type Step = 'start' | 'start-approx' | 'duration' | 'cycle';

// 'start-approx' is a sub-screen of step 1, not a step of its own.
const STEP_DISPLAY_NUMBER: Record<Step, number> = { start: 1, 'start-approx': 1, duration: 2, cycle: 3 };

function parsePositiveInt(value: string): number | null {
  const parsed = Number(value);
  return value.trim() !== '' && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseValidPastOrTodayDate(value: string): string | null {
  if (!ISO_DATE_PATTERN.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || toISODate(parsed) !== value) return null;
  return value <= toISODate(new Date()) ? value : null;
}

export default function OnboardingScreen() {
  const completeOnboarding = useCycleStore((state) => state.completeOnboarding);

  const [step, setStep] = useState<Step>('start');
  // Which start-date screen last actually supplied a value — Back from "duration"
  // returns there, rather than always landing back on the exact-date screen.
  const [lastStartScreen, setLastStartScreen] = useState<Step>('start');
  const [periodStartDate, setPeriodStartDate] = useState('');
  const [averagePeriodLength, setAveragePeriodLength] = useState('');
  const [averageCycleLength, setAverageCycleLength] = useState('');
  const [error, setError] = useState<string | null>(null);

  const goToStep = (nextStep: Step) => {
    setError(null);
    setStep(nextStep);
  };

  const continueFromStart = () => {
    if (!parseValidPastOrTodayDate(periodStartDate.trim())) {
      setError('Enter the storm start date as YYYY-MM-DD, not in the future, or pick "I\'m not sure".');
      return;
    }
    setLastStartScreen('start');
    goToStep('duration');
  };

  const selectApproxStartDate = (daysAgo: number) => {
    setPeriodStartDate(addDays(toISODate(new Date()), -daysAgo));
    setLastStartScreen('start-approx');
    goToStep('duration');
  };

  const continueFromDuration = () => {
    if (!parsePositiveInt(averagePeriodLength)) {
      setError('Enter how many days your storm usually lasts.');
      return;
    }
    goToStep('cycle');
  };

  const useTypicalPeriodLength = () => {
    setAveragePeriodLength(String(DEFAULT_PERIOD_LENGTH));
    goToStep('cycle');
  };

  const finish = (cycleLengthValue: string) => {
    const validStartDate = parseValidPastOrTodayDate(periodStartDate.trim());
    const validPeriodLength = parsePositiveInt(averagePeriodLength);
    const validCycleLength = parsePositiveInt(cycleLengthValue);

    if (!validStartDate || !validPeriodLength) {
      // Shouldn't happen — earlier steps already validated these. Send back to fix.
      goToStep(!validStartDate ? lastStartScreen : 'duration');
      return;
    }
    if (!validCycleLength) {
      setError('Enter how many days usually pass between storms.');
      return;
    }

    setError(null);
    const periodEndDate = deriveInitialPeriodEndDate(validStartDate, validPeriodLength, toISODate(new Date()));

    completeOnboarding(
      { averageCycleLength: validCycleLength, averagePeriodLength: validPeriodLength },
      { periodStartDate: validStartDate, ...(periodEndDate ? { periodEndDate } : {}) }
    );
  };

  const useTypicalCycleLength = () => finish(String(DEFAULT_CYCLE_LENGTH));

  const goBack = () => {
    if (step === 'start-approx') return goToStep('start');
    if (step === 'duration') return goToStep(lastStartScreen);
    if (step === 'cycle') return goToStep('duration');
  };

  // Temporary dev affordance, kept intentionally: doubles as a preview of a possible
  // future "skip these questions" production option — open question, not decided yet.
  const skipWithDummyData = () => {
    completeOnboarding(
      { averageCycleLength: 28, averagePeriodLength: 5 },
      { periodStartDate: toISODate(new Date()) }
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.step}>
        Step {STEP_DISPLAY_NUMBER[step]} of {TOTAL_STEPS}
      </Text>

      {step === 'start' && (
        <View style={styles.field}>
          <Text style={styles.title}>When did your last storm start?</Text>
          <Text style={styles.label}>YYYY-MM-DD</Text>
          <TextInput
            style={styles.input}
            value={periodStartDate}
            onChangeText={setPeriodStartDate}
            placeholder="2026-07-01"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable onPress={() => goToStep('start-approx')}>
            <Text style={styles.notSureLink}>I'm not sure of the exact date</Text>
          </Pressable>
        </View>
      )}

      {step === 'start-approx' && (
        <View style={styles.field}>
          <Text style={styles.title}>Roughly, when did it start?</Text>
          <View style={styles.chipRow}>
            {APPROX_START_OPTIONS.map((option) => (
              <Pressable key={option.label} style={styles.chip} onPress={() => selectApproxStartDate(option.daysAgo)}>
                <Text style={styles.chipText}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {step === 'duration' && (
        <View style={styles.field}>
          <Text style={styles.title}>How many days does a storm usually last?</Text>
          <TextInput
            style={styles.input}
            value={averagePeriodLength}
            onChangeText={setAveragePeriodLength}
            placeholder="5"
            keyboardType="number-pad"
          />
          <Pressable onPress={useTypicalPeriodLength}>
            <Text style={styles.notSureLink}>
              Not sure? Use a typical {DEFAULT_PERIOD_LENGTH} days — we'll learn your real rhythm after a few storms.
            </Text>
          </Pressable>
        </View>
      )}

      {step === 'cycle' && (
        <View style={styles.field}>
          <Text style={styles.title}>How many days usually pass between storms?</Text>
          <TextInput
            style={styles.input}
            value={averageCycleLength}
            onChangeText={setAverageCycleLength}
            placeholder="28"
            keyboardType="number-pad"
          />
          <Pressable onPress={useTypicalCycleLength}>
            <Text style={styles.notSureLink}>
              Not sure? Use a typical {DEFAULT_CYCLE_LENGTH} days — we'll learn your real rhythm after a few storms.
            </Text>
          </Pressable>
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.buttonRow}>
        {step !== 'start' && (
          <Pressable style={styles.backButton} onPress={goBack}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
        )}
        {step === 'start' && (
          <Pressable style={styles.submitButton} onPress={continueFromStart}>
            <Text style={styles.submitButtonText}>Continue</Text>
          </Pressable>
        )}
        {step === 'duration' && (
          <Pressable style={styles.submitButton} onPress={continueFromDuration}>
            <Text style={styles.submitButtonText}>Continue</Text>
          </Pressable>
        )}
        {step === 'cycle' && (
          <Pressable style={styles.submitButton} onPress={() => finish(averageCycleLength)}>
            <Text style={styles.submitButtonText}>Finish</Text>
          </Pressable>
        )}
      </View>

      {step === 'start' && (
        <Pressable style={styles.devButton} onPress={skipWithDummyData}>
          <Text style={styles.devButtonText}>Skip with dummy data (dev)</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'stretch', justifyContent: 'center', padding: 24, gap: 16 },
  step: { fontSize: 13, textAlign: 'center', color: '#888' },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center', marginBottom: 8 },
  field: { gap: 6 },
  label: { fontSize: 14, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, fontSize: 16 },
  notSureLink: { fontSize: 13, color: '#3a5a78', textAlign: 'center', marginTop: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#eee', borderRadius: 16 },
  chipText: { fontSize: 13 },
  error: { color: '#b00020', fontSize: 13, textAlign: 'center' },
  buttonRow: { flexDirection: 'row', gap: 12 },
  backButton: { flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#eee', alignItems: 'center' },
  backButtonText: { fontSize: 16, fontWeight: '600' },
  submitButton: { flex: 2, paddingVertical: 12, borderRadius: 8, backgroundColor: '#3a5a78', alignItems: 'center' },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  devButton: { paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#eee', borderRadius: 8, alignItems: 'center' },
  devButtonText: { fontSize: 14 },
});
