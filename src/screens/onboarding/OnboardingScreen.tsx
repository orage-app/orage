import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCycleStore } from '../../store/cycleStore';

export default function OnboardingScreen() {
  const completeOnboarding = useCycleStore((state) => state.completeOnboarding);

  // Temporary dev affordance to reach MainTabs before Phase 7 builds the real onboarding form.
  const skipWithDummyData = () => {
    completeOnboarding(
      { averageCycleLength: 28, averagePeriodLength: 5 },
      { periodStartDate: new Date().toISOString().slice(0, 10) }
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Onboarding</Text>
      <Pressable style={styles.devButton} onPress={skipWithDummyData}>
        <Text style={styles.devButtonText}>Skip with dummy data (dev)</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { fontSize: 20, fontWeight: '600' },
  devButton: { paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#eee', borderRadius: 8 },
  devButtonText: { fontSize: 14 },
});
