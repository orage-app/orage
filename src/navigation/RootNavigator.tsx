import { useEffect, useRef, useState } from 'react';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import {
  createNavigationContainerRef,
  NavigationContainer,
  NavigationState,
  NavigatorScreenParams,
} from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useCycleStore } from '../store/cycleStore';
import OnboardingScreen from '../screens/onboarding/OnboardingScreen';
import JournalOfferSheet from '../components/journal/JournalOfferSheet';
import JournalScreen from '../screens/JournalScreen';
import YourCyclesScreen from '../screens/YourCyclesScreen';
import HiddenBehindSheets from './HiddenBehindSheets';
import TabNavigator, { MainTabsParamList } from './TabNavigator';
import { getTodayISO } from '../domain/dateMath';
import { ReminderKind } from '../domain/reminders';
import { openReminder } from './reminderAction';
import { withoutNestedNavigate } from './savedState';
import { useAppLanguage } from '../hooks/useAppLanguage';
import { useReminderScheduling } from '../hooks/useReminderScheduling';
import { useTodayISO } from '../hooks/useTodayISO';
import { useReminderTap } from '../store/reminderScheduler';

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: NavigatorScreenParams<MainTabsParamList> | undefined;
  Journal: { date?: string } | undefined;
  YourCycles: { storm?: number } | undefined; // storm: open on that storm (index, oldest first)
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Routes drawn as a bottom sheet (SheetScreen) over the current screen: the route itself is
// transparent and doesn't animate; the sheet slides up and down on its own.
const SHEET_ROUTE: NativeStackNavigationOptions = {
  presentation: 'transparentModal',
  animation: 'none',
  contentStyle: { backgroundColor: 'transparent' },
};

export default function RootNavigator() {
  // Read first, so every screen below renders in it. A new language rebuilds the screens (keyed
  // below) where they were: the open tab and route sheets come back from the saved navigation
  // state (without a reminder tap's nested navigate, which a rebuild replays: E43), small sheets
  // close.
  const language = useAppLanguage();
  const navigationState = useRef<NavigationState | undefined>(undefined);
  const hasOnboarded = useCycleStore((state) => state.currentCycle !== null);
  const [navigationReady, setNavigationReady] = useState(false);
  // At launch and on each new day: a storm logged for tomorrow after the phone's date went back a
  // day (flying west over the date line) moves to today (followPhoneDay).
  const todayISO = useTodayISO();
  const followToday = useCycleStore((state) => state.followToday);
  useEffect(() => followToday(todayISO), [todayISO, followToday]);
  useReminderScheduling(language);
  const { dismissAll } = useBottomSheetModal();
  useReminderTap(
    (kind: ReminderKind) => openReminder(kind, getTodayISO(), Date.now(), dismissAll, navigationRef.dispatch),
    navigationReady && hasOnboarded
  );

  return (
    <NavigationContainer
      key={language}
      ref={navigationRef}
      initialState={navigationState.current}
      onStateChange={(state) => (navigationState.current = state && withoutNestedNavigate(state))}
      onReady={() => setNavigationReady(true)}
    >
      <HiddenBehindSheets>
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
      </HiddenBehindSheets>
      {hasOnboarded && <JournalOfferSheet />}
    </NavigationContainer>
  );
}
