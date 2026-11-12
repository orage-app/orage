import {
  BaseNavigationContainer,
  CommonActions,
  createNavigatorFactory,
  createNavigationContainerRef,
  NavigationState,
  ParamListBase,
  StackRouter,
  TabRouter,
  useNavigation,
  useNavigationBuilder,
  useRoute,
} from '@react-navigation/core';
import { ReactNode, useEffect } from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getReminderAction } from '../reminderAction';
import { withoutNestedNavigate } from '../savedState';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Two plain navigators on React Navigation's own routers (the app's stack and tabs, without their
// native views), so a rebuilt container restores its state through the real code.
function StackView({ children }: { children: ReactNode }) {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(StackRouter, { children });
  return <NavigationContent>{descriptors[state.routes[state.index].key].render()}</NavigationContent>;
}
function TabView({ children }: { children: ReactNode }) {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(TabRouter, { children });
  return <NavigationContent>{descriptors[state.routes[state.index].key].render()}</NavigationContent>;
}
const Stack = createNavigatorFactory(StackView)();
const Tab = createNavigatorFactory(TabView)();

// Home as the app has it: an openUpdate param is handled once, then cleared (HomeScreen, MIN-2).
let opened: number[] = [];
function Home() {
  const openUpdate = (useRoute().params as { openUpdate?: number } | undefined)?.openUpdate;
  const navigation = useNavigation();
  useEffect(() => {
    if (openUpdate === undefined) return;
    opened.push(openUpdate);
    navigation.setParams({ openUpdate: undefined } as never);
  }, [openUpdate, navigation]);
  return null;
}
const Settings = () => null;
function Tabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Home" component={Home} />
      <Tab.Screen name="Settings" component={Settings} />
    </Tab.Navigator>
  );
}

// RootNavigator's language change: the container keyed anew, its saved state handed back.
describe('the navigation state kept across a rebuild', () => {
  const navigation = createNavigationContainerRef<ParamListBase>();
  let saved: NavigationState | undefined;
  let tree: ReactTestRenderer;
  const render = (language: string, keep: (state: NavigationState) => NavigationState) => (
    <BaseNavigationContainer
      key={language}
      ref={navigation}
      initialState={saved}
      onStateChange={(state) => (saved = state && keep(state))}
    >
      <Stack.Navigator>
        <Stack.Screen name="MainTabs" component={Tabs} />
      </Stack.Navigator>
    </BaseNavigationContainer>
  );
  const tabState = () => {
    const tabs = navigation.getRootState()?.routes[0]?.state;
    if (!tabs?.routeNames || tabs.index === undefined || !tabs.key) throw new Error('the tabs aren’t drawn');
    return { key: tabs.key, open: tabs.routeNames[tabs.index] };
  };
  const openTab = () => tabState().open;
  const tapStormReminderThenGoToSettings = (keep: (state: NavigationState) => NavigationState) => {
    opened = [];
    saved = undefined;
    act(() => {
      tree = create(render('en', keep));
    });
    act(() => navigation.dispatch(getReminderAction('stormComing', '2026-11-12', 1000)));
    // The Settings tab pressed: a navigate inside the tabs, the stack's MainTabs params untouched.
    act(() => navigation.dispatch({ ...CommonActions.navigate('Settings'), target: tabState().key }));
    expect(openTab()).toBe('Settings');
    expect(opened).toEqual([1000]);
    act(() => tree.update(render('fr', keep))); // the language changed in Settings
  };
  afterEach(() => act(() => tree.unmount()));

  it('as React Navigation keeps it, replays the reminder tap on a rebuild (the cause of E43)', () => {
    tapStormReminderThenGoToSettings((state) => state);
    expect(opened).toEqual([1000, 1000]);
  });

  it('kept without the nested navigate, stays on Settings and opens nothing again', () => {
    tapStormReminderThenGoToSettings(withoutNestedNavigate);
    expect(opened).toEqual([1000]);
    expect(openTab()).toBe('Settings');
  });
});

describe('withoutNestedNavigate', () => {
  it('drops a nested navigate already followed, at every level, and keeps the routes’ own params', () => {
    const state = {
      routes: [
        {
          key: 'tabs',
          name: 'MainTabs',
          params: { screen: 'Home', params: { openUpdate: 1 }, pop: true },
          state: { routes: [{ key: 'home', name: 'Home', params: { openUpdate: 1, keep: 2 } }], index: 0 },
        },
        { key: 'journal', name: 'Journal', params: { date: '2026-11-12' } },
        { key: 'unopened', name: 'Unopened', params: { screen: 'Inner' } },
      ],
      index: 1,
    };
    expect(withoutNestedNavigate(state)).toEqual({
      routes: [
        {
          key: 'tabs',
          name: 'MainTabs',
          params: undefined,
          state: { routes: [{ key: 'home', name: 'Home', params: { openUpdate: 1, keep: 2 } }], index: 0 },
        },
        { key: 'journal', name: 'Journal', params: { date: '2026-11-12' } },
        { key: 'unopened', name: 'Unopened', params: { screen: 'Inner' } }, // not drawn yet: kept
      ],
      index: 1,
    });
  });
});
