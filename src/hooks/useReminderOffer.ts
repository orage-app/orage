import { useRef } from 'react';
import { Platform } from 'react-native';
import { getTodayISO } from '../domain/dateMath';
import { ReminderOffer, shouldOfferReminders } from '../domain/reminders';
import { notificationsSupported } from '../store/notifications';
import { usePrefsStore } from '../store/prefsStore';
import { useNotificationPermission } from './useNotificationPermission';

// Dev builds on web show the offer too, to check its look: with no notifications there, Turn on
// leads to the refused card.
const offerSupported = notificationsSupported || (__DEV__ && Platform.OS === 'web');

export interface ReminderOfferState {
  visible: boolean;
  refused: boolean; // the phone said no: the offer leads to its settings instead
  turnOn: () => void;
  notNow: () => void;
  openSettings: () => void;
}

// A one-time offer of a group of reminders. The phone's permission prompt only comes after Turn
// on, never cold; refused, the offer points to the phone's settings, and allowing them there
// counts as a yes — while the offer still stands. After Not now the notifications are hers to
// allow: nothing switches the declined group on by itself (pain test MAJ-1).
export function useReminderOffer(offer: ReminderOffer): ReminderOfferState {
  const pending = usePrefsStore((s) => shouldOfferReminders(offer, s.reminders, s.remindersOffered));
  const answer = usePrefsStore((s) => s.answerReminderOffer);
  const asked = useRef(false); // she tapped Turn on and the phone said no

  // The notifications allowed in the phone's settings count as a yes only while she went there
  // from the offer and it is still unanswered.
  const ask = useNotificationPermission(() => {
    if (!asked.current) return;
    const { reminders, remindersOffered } = usePrefsStore.getState();
    if (shouldOfferReminders(offer, reminders, remindersOffered)) answer(offer, true, getTodayISO());
  });

  const turnOn = async () => {
    const result = await ask.ask();
    if (result === 'granted') answer(offer, true, getTodayISO());
    else asked.current = true;
  };

  return {
    visible: offerSupported && pending,
    refused: ask.refused,
    turnOn,
    notNow: () => {
      asked.current = false; // nothing about the offer stays armed (MAJ-1)
      answer(offer, false, getTodayISO());
    },
    openSettings: ask.openSettings,
  };
}
