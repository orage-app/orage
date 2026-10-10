import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getTodayISO } from '../domain/dateMath';
import { ReminderOffer, shouldOfferReminders } from '../domain/reminders';
import {
  getNotificationPermission,
  notificationsSupported,
  openNotificationSettings,
  requestNotificationPermission,
} from '../store/notifications';
import { usePrefsStore } from '../store/prefsStore';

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
// on, never cold; refused, the offer points to the phone's settings and asks again once allowed.
export function useReminderOffer(offer: ReminderOffer): ReminderOfferState {
  const pending = usePrefsStore((s) => shouldOfferReminders(offer, s.reminders, s.remindersOffered));
  const answer = usePrefsStore((s) => s.answerReminderOffer);
  const [refused, setRefused] = useState(false);

  // Coming back from the phone's settings with notifications allowed: back to the question.
  useEffect(() => {
    if (!refused) return;
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && (await getNotificationPermission()) === 'granted') setRefused(false);
    });
    return () => subscription.remove();
  }, [refused]);

  const turnOn = async () => {
    const result = await requestNotificationPermission();
    if (result === 'granted') answer(offer, true, getTodayISO());
    else setRefused(true);
  };

  return {
    visible: offerSupported && pending,
    refused,
    turnOn,
    notNow: () => answer(offer, false, getTodayISO()),
    openSettings: () => openNotificationSettings(),
  };
}
