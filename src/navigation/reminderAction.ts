import { CommonActions } from '@react-navigation/native';
import { ReminderKind } from '../domain/reminders';

// A storm reminder opens Home's Update sheet; the journal one, today's page. `pop` goes back to the
// route when it's already in the stack (a sheet route open over Home closes, its draft guard
// asking first) instead of stacking a second one on top.
export function getReminderAction(kind: ReminderKind, todayISO: string, now: number) {
  return kind === 'journal'
    ? CommonActions.navigate('Journal', { date: todayISO }, { pop: true })
    : CommonActions.navigate('MainTabs', { screen: 'Home', params: { openUpdate: now } }, { pop: true });
}
