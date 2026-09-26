import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useCycleStore } from '../store/cycleStore';
import OnboardingScreen from '../screens/onboarding/OnboardingScreen';
import JournalScreen from '../screens/JournalScreen';
import TabNavigator from './TabNavigator';
import { radii } from '../theme';

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: undefined;
  Journal: { date?: string } | undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const hasOnboarded = useCycleStore((state) => state.currentCycle !== null);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {hasOnboarded ? (
          <>
            <Stack.Screen name="MainTabs" component={TabNavigator} />
            <Stack.Screen
              name="Journal"
              component={JournalScreen}
              options={{
                // Native bottom sheet: drag it down to dismiss, like any mobile sheet.
                presentation: 'formSheet',
                sheetAllowedDetents: [0.94],
                sheetCornerRadius: radii.sheet,
              }}
            />
          </>
        ) : (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
