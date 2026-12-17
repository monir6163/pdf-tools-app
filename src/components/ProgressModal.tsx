import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { Button } from './Button';

interface ProgressModalProps {
  visible: boolean;
  progress: number;
  onCancel: () => void;
}

const KEEP_AWAKE_TAG = 'pdf-tools-job';

export function ProgressModal({ visible, progress, onCancel }: ProgressModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));

  useEffect(() => {
    if (!visible) return;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t('progress.working')}</Text>
          <Text style={[styles.pct, { color: colors.primary }]}>{pct}%</Text>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <View style={[styles.fill, { backgroundColor: colors.primary, width: `${pct}%` }]} />
          </View>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('progress.keepOpen')}</Text>
          <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  pct: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  hint: { fontSize: 13, textAlign: 'center' },
});
