import { StackRouter } from '@react-navigation/routers';
import { getReminderAction, openReminder } from '../reminderAction';

const routeNames = ['MainTabs', 'Journal', 'YourCycles'];
const router = StackRouter({});
const options = { routeNames, routeParamList: {}, routeGetIdList: {} };

function stackOf(...names: string[]) {
  const initial = router.getInitialState(options);
  return { ...initial, routes: names.map((name, i) => ({ key: `${name}-${i}`, name })), index: names.length - 1 };
}

function apply(state: ReturnType<typeof stackOf>, action: ReturnType<typeof getReminderAction>) {
  const next = router.getStateForAction(state, action, options);
  if (!next || !('routes' in next)) throw new Error('action not handled');
  return next;
}

describe('getReminderAction', () => {
  it('a storm reminder tapped over an open sheet route goes back to Home instead of stacking a second one', () => {
    for (const [sheet, kind] of [
      ['Journal', 'stormComing'],
      ['YourCycles', 'stormLate'],
      ['Journal', 'stormStillLogged'],
    ] as const) {
      const next = apply(stackOf('MainTabs', sheet), getReminderAction(kind, '2026-10-11', 42));
      expect(next.routes.map((r) => r.name)).toEqual(['MainTabs']);
      expect(next.routes[0].params).toEqual({ screen: 'Home', params: { openUpdate: 42 } });
    }
  });

  it('a storm reminder on Home just opens the Update sheet', () => {
    const next = apply(stackOf('MainTabs'), getReminderAction('stormComing', '2026-10-11', 42));
    expect(next.routes.map((r) => r.name)).toEqual(['MainTabs']);
  });

  it('a journal reminder opens today\'s page, once', () => {
    expect(apply(stackOf('MainTabs'), getReminderAction('journal', '2026-10-11', 42)).routes.map((r) => r.name)).toEqual([
      'MainTabs',
      'Journal',
    ]);
    const fromCycles = apply(stackOf('MainTabs', 'Journal', 'YourCycles'), getReminderAction('journal', '2026-10-11', 42));
    expect(fromCycles.routes.map((r) => r.name)).toEqual(['MainTabs', 'Journal']);
    expect(fromCycles.routes[1].params).toEqual({ date: '2026-10-11' });
  });
});

describe('openReminder', () => {
  it.each(['journal', 'stormComing'] as const)(
    'a %s reminder closes the small sheets before navigating (none stays on top of the page it opens)',
    (kind) => {
      const steps: string[] = [];
      openReminder(
        kind,
        '2026-10-11',
        42,
        () => steps.push('dismiss sheets'),
        (action) => steps.push(`navigate ${(action.payload as { name: string }).name}`)
      );
      expect(steps).toEqual(['dismiss sheets', `navigate ${kind === 'journal' ? 'Journal' : 'MainTabs'}`]);
    }
  );
});
