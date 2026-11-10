import { useEffect, useRef } from 'react';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { REMINDER_OFFER_COPY, shouldOfferReminders } from '../../domain/reminders';
import { useReminderOffer } from '../../hooks/useReminderOffer';
import { usePrefsStore } from '../../store/prefsStore';
import NotificationsOffCard from '../NotificationsOffCard';
import SheetHeading from '../home/SheetHeading';
import { Button, SheetModal } from '../ui';
import { t } from '../../i18n';

// The journal nudge, offered once in a small sheet right after the journal closes on a freshly
// written page (not inside the page, where it sat below the fold). Any answer is final: Turn on,
// Not now, or closing the sheet (counts as Not now). Refused by the phone, it's the shared
// notifications-off card.
export default function JournalOfferSheet() {
  const due = usePrefsStore((s) => s.journalOfferDue);
  const setDue = usePrefsStore((s) => s.setJournalOfferDue);
  const { visible, refused, turnOn, notNow, openSettings } = useReminderOffer('journal');
  const sheetRef = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (!due) return;
    setDue(false);
    if (visible) sheetRef.current?.present();
  }, [due, visible, setDue]);

  // Answered (Turn on, or allowed in the phone's settings): the sheet goes.
  useEffect(() => {
    if (!visible) sheetRef.current?.dismiss();
  }, [visible]);

  // Closed without an answer (drag, tap outside, back): Not now.
  const onDismiss = () => {
    const { reminders, remindersOffered } = usePrefsStore.getState();
    if (shouldOfferReminders('journal', reminders, remindersOffered)) notNow();
  };

  const close = () => sheetRef.current?.dismiss();
  if (refused) {
    return (
      <SheetModal sheetRef={sheetRef} onDismiss={onDismiss}>
        <NotificationsOffCard openSettings={openSettings} notNow={close} />
      </SheetModal>
    );
  }

  const { title, body } = REMINDER_OFFER_COPY.journal;
  return (
    <SheetModal sheetRef={sheetRef} onDismiss={onDismiss}>
      <SheetHeading title={title} hint={body} />
      <Button label={t('reminders.turnOn')} onPress={turnOn} />
      <Button label={t('common.notNow')} variant="link" onPress={close} />
    </SheetModal>
  );
}
