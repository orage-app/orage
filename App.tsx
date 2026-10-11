import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import RootNavigator from './src/navigation/RootNavigator';
import { removeExportFiles } from './src/store/exportData';
import { fontAssets } from './src/theme';

// An export from an earlier session has done its job by now.
removeExportFiles();

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  // Fonts are bundled, so this resolves almost instantly; on error, render with system fonts.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <RootNavigator />
        </BottomSheetModalProvider>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
