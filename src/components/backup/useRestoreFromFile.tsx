import { ReactElement, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Button, SheetModal } from '../ui';
import { Backup, backupHasReminders, getRestoreCopy, readBackup, RestoreOffer } from '../../domain/backup';
import { useTodayISO } from '../../hooks/useTodayISO';
import { pickBackupFile } from '../../store/importData';
import { notificationsSupported, requestNotificationPermission } from '../../store/notifications';
import { restoreAllData } from '../../store/userData';
import { colors, typography } from '../../theme';

interface RestoreFromFile {
  choose: () => Promise<void>; // opens the file picker, then the sheet
  sheet: ReactElement;
}

// "Restore from a file", in Settings (`replacing` what's there) and on onboarding's Welcome: the
// system file picker, then a sheet saying what the file holds (or why it can't be used) before
// anything changes. The data is replaced once the sheet has closed (onboarding's screen goes
// away with it); a backup with reminders on asks the phone for permission.
export function useRestoreFromFile(replacing: boolean, onRestored?: () => void): RestoreFromFile {
  const todayISO = useTodayISO();
  const sheetRef = useRef<BottomSheetModal>(null);
  const [offer, setOffer] = useState<RestoreOffer | null>(null);
  const confirmed = useRef<Backup | null>(null);

  const choose = async () => {
    let text: string | null;
    try {
      text = await pickBackupFile();
    } catch {
      text = ''; // couldn't be read: reported as damaged
    }
    if (text === null) return;
    const read = readBackup(text);
    setOffer(read.ok ? { kind: 'confirm', backup: read.backup } : { kind: 'problem', problem: read.problem });
    sheetRef.current?.present();
  };

  const onDismiss = () => {
    const backup = confirmed.current;
    confirmed.current = null;
    if (!backup) return;
    restoreAllData(backup);
    if (notificationsSupported && backupHasReminders(backup)) requestNotificationPermission();
    onRestored?.();
  };

  const copy = offer && getRestoreCopy(offer, replacing, todayISO);
  const confirm = () => {
    if (offer?.kind === 'confirm') {
      confirmed.current = offer.backup;
      sheetRef.current?.dismiss();
    } else {
      choose();
    }
  };

  const sheet = (
    <SheetModal sheetRef={sheetRef} onDismiss={onDismiss}>
      {copy && (
        <>
          <Text style={typography.cardTitle}>{copy.title}</Text>
          <Text style={[typography.body, styles.secondary]}>{copy.body}</Text>
          <Button label={copy.confirm} onPress={confirm} />
          <Button label={copy.dismiss} variant="link" onPress={() => sheetRef.current?.dismiss()} />
        </>
      )}
    </SheetModal>
  );

  return { choose, sheet };
}

const styles = StyleSheet.create({
  secondary: { color: colors.textSecondary },
});
