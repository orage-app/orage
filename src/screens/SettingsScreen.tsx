import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCycleStore } from '../store/cycleStore';

export default function SettingsScreen() {
  const clearAll = useCycleStore((state) => state.clearAll);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      {/* Temporary dev affordance until Phase 12 builds the real "clear local data" action */}
      <Pressable style={styles.devButton} onPress={clearAll}>
        <Text style={styles.devButtonText}>Reset onboarding (dev)</Text>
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
