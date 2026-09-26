import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useCycleStore } from '../store/cycleStore';
import OnboardingScreen from '../screens/onboarding/OnboardingScreen';
import JournalScreen from '../screens/JournalScreen';
import PassedCyclesScreen from '../screens/PassedCyclesScreen';
import TabNavigator from './TabNavigator';
import { NativeStackNavigationOptions } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: undefined;
  Journal: { date?: string } | undefined;
  PassedCycles: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Routes drawn as a bottom sheet (SheetScreen) over the current screen: the route itself is
// transparent and doesn't animate; the sheet slides up and down on its own.
const SHEET_ROUTE: NativeStackNavigationOptions = {
  presentation: 'transparentModal',
  animation: 'none',
  contentStyle: { backgroundColor: 'transparent' },
};

export default function RootNavigator() {
  const hasOnboarded = useCycleStore((state) => state.currentCycle !== null);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {hasOnboarded ? (
          <>
            <Stack.Screen name="MainTabs" component={TabNavigator} />
            <Stack.Screen name="Journal" component={JournalScreen} options={SHEET_ROUTE} />
            <Stack.Screen name="PassedCycles" component={PassedCyclesScreen} options={SHEET_ROUTE} />
          </>
        ) : (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
