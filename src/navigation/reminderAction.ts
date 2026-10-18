import { CommonActions, NavigationAction } from '@react-navigation/native';
import { ReminderKind } from '../domain/reminders';

// A storm reminder opens Home's Update sheet; the journal one, today's page. `pop` goes back to the
// route when it's already in the stack (a sheet route open over Home closes, its draft guard
// asking first) instead of stacking a second one on top.
export function getReminderAction(kind: ReminderKind, todayISO: string, now: number) {
  return kind === 'journal'
    ? CommonActions.navigate('Journal', { date: todayISO }, { pop: true })
    : CommonActions.navigate('MainTabs', { screen: 'Home', params: { openUpdate: now } }, { pop: true });
}

// A reminder tap. The small sheets (SheetModal: Update, Delete my data, restore, the journal offer)
// float above every route, so navigating alone left them on top (the journal opened over the Update
// sheet, and back closed the hidden sheet first): they close first. A storm reminder then opens
// the Update sheet afresh.
export function openReminder(
  kind: ReminderKind,
  todayISO: string,
  now: number,
  dismissSheets: () => void,
  dispatch: (action: NavigationAction) => void
) {
  dismissSheets();
  dispatch(getReminderAction(kind, todayISO, now));
}
