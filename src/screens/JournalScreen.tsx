import { StyleSheet, Text, View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/RootNavigator';

type JournalRouteProp = RouteProp<RootStackParamList, 'Journal'>;

export default function JournalScreen() {
  const route = useRoute<JournalRouteProp>();
  const date = route.params?.date ?? 'today';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Journal</Text>
      <Text>{date}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '600' },
});
