import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from '../components/Icon';
import { glyphs, IconName } from '../components/icons/glyphs.generated';
import { Button, Card } from '../components/ui';
import { colors, sizes, spacing, typography } from '../theme';

const ICON_SIZES = [sizes.iconSm, sizes.iconMd, sizes.iconLg];

// Dev builds only: every mapped icon at 16 / 20 / 24pt on its square frame, to check the set.
export default function IconGallery() {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.gallery}>
      <Button variant="link" label={open ? 'Hide icons (dev)' : 'Show icons (dev)'} onPress={() => setOpen(!open)} />
      {open && (
        <Card style={styles.card}>
          {(Object.keys(glyphs) as IconName[]).map((name) => (
            <View key={name} style={styles.row}>
              {ICON_SIZES.map((size) => (
                <View key={size} style={[styles.frame, { width: size, height: size }]}>
                  <Icon name={name} size={size} />
                </View>
              ))}
              <Text style={typography.label}>{name}</Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { gap: spacing.sm },
  card: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  frame: { backgroundColor: colors.divider },
});
