import { NavigationState, PartialState } from '@react-navigation/native';

type SavedState = NavigationState | PartialState<NavigationState>;

// What a navigate into a nested screen leaves on its parent route's params (getReminderAction's
// `{ screen: 'Home', params: { openUpdate } }`). React Navigation reads it once, but a rebuilt
// container has forgotten that, reads it again and replays it: after a storm reminder tap, every
// language change turned to Home and opened the Update sheet (TEST_FINDINGS E43).
const NAVIGATE_KEYS = ['screen', 'params', 'initial', 'path', 'state', 'merge', 'pop'];

// The navigation state kept for a rebuild (RootNavigator's language change), without those
// instructions: the open tab and screens come back from the nested state itself.
export function withoutNestedNavigate<S extends SavedState>(state: S): S {
  return {
    ...state,
    routes: state.routes.map((route) => {
      const params = route.params as Record<string, unknown> | undefined;
      // Only once the nested navigator holds its own state: before that, the instruction is still
      // where it's going.
      const navigated =
        route.state !== undefined &&
        params !== undefined &&
        (typeof params.screen === 'string' || params.state !== undefined);
      const kept = navigated
        ? Object.fromEntries(Object.entries(params).filter(([key]) => !NAVIGATE_KEYS.includes(key)))
        : params;
      return {
        ...route,
        params: kept !== undefined && Object.keys(kept).length === 0 ? undefined : kept,
        ...(route.state ? { state: withoutNestedNavigate(route.state as SavedState) } : {}),
      };
    }),
  } as S;
}
