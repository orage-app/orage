import { useState } from 'react';
import { createNavigationContainerRef, NavigationContainer, NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useCycleStore } from '../store/cycleStore';
import OnboardingScreen from '../screens/onboarding/OnboardingScreen';
import JournalOfferSheet from '../components/journal/JournalOfferSheet';
import JournalScreen from '../screens/JournalScreen';
import YourCyclesScreen from '../screens/YourCyclesScreen';
import TabNavigator, { MainTabsParamList } from './TabNavigator';
import { getTodayISO } from '../domain/dateMath';
import { ReminderKind } from '../domain/reminders';
import { useReminderScheduling } from '../hooks/useReminderScheduling';
import { useReminderTap } from '../store/reminderScheduler';
import { NativeStackNavigationOptions } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: NavigatorScreenParams<MainTabsParamList> | undefined;
  Journal: { date?: string } | undefined;
  YourCycles: { storm?: number } | undefined; // storm: open on that storm (index, oldest first)
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

// A storm reminder opens Home's Update sheet; the journal one, today's page.
function openReminder(kind: ReminderKind) {
  if (kind === 'journal') navigationRef.navigate('Journal', { date: getTodayISO() });
  else navigationRef.navigate('MainTabs', { screen: 'Home', params: { openUpdate: Date.now() } });
}

// Routes drawn as a bottom sheet (SheetScreen) over the current screen: the route itself is
// transparent and doesn't animate; the sheet slides up and down on its own.
const SHEET_ROUTE: NativeStackNavigationOptions = {
  presentation: 'transparentModal',
  animation: 'none',
  contentStyle: { backgroundColor: 'transparent' },
};

export default function RootNavigator() {
  const hasOnboarded = useCycleStore((state) => state.currentCycle !== null);
  const [navigationReady, setNavigationReady] = useState(false);
  useReminderScheduling();
  useReminderTap(openReminder, navigationReady && hasOnboarded);

  return (
    <NavigationContainer ref={navigationRef} onReady={() => setNavigationReady(true)}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {hasOnboarded ? (
          <>
            <Stack.Screen name="MainTabs" component={TabNavigator} />
            <Stack.Screen name="Journal" component={JournalScreen} options={SHEET_ROUTE} />
            <Stack.Screen name="YourCycles" component={YourCyclesScreen} options={SHEET_ROUTE} />
          </>
        ) : (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        )}
      </Stack.Navigator>
      {hasOnboarded && <JournalOfferSheet />}
    </NavigationContainer>
  );
}
