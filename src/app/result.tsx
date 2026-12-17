import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { openFile, saveToDevice, shareFile } from '@/core/storage/exportManager';
import { useFileIndex } from '@/core/storage/fileIndex';
import { formatBytes, percentSaved } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

export default function ResultScreen() {
  const { id, originalSize, keptOriginal } = useLocalSearchParams<{
    id?: string;
    originalSize?: string;
    keptOriginal?: string;
  }>();
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const file = useFileIndex((s) => s.files.find((f) => f.id === id));

  if (!file) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Button label={t('common.done')} onPress={() => router.replace('/(tabs)')} />
      </View>
    );
  }

  const handleSave = async () => {
    try {
      const saved = await saveToDevice(file.path, file.name);
      if (saved) Alert.alert(t('result.savedTo'));
    } catch {
      Alert.alert(t('errors.title'), t('result.saveFailed'));
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="checkmark-circle" size={64} color={colors.success} />
        <Text style={[styles.title, { color: colors.text }]}>{t('result.success')}</Text>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {file.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {[
            formatBytes(file.sizeBytes, i18n.language),
            file.pageCount ? t('common.pages', { count: file.pageCount }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {originalSize ? (
          <Text style={[styles.savings, { color: keptOriginal === '1' ? colors.textMuted : colors.success }]}>
            {keptOriginal === '1'
              ? t('result.keptOriginal')
              : `${t('result.original', { size: formatBytes(Number(originalSize), i18n.language) })} · ${t('result.savedPct', { pct: percentSaved(Number(originalSize), file.sizeBytes) })}`}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={t('common.open')}
          icon="open-outline"
          onPress={() => void openFile(file.path, file.name)}
        />
        <Button
          label={t('common.share')}
          icon="share-outline"
          variant="secondary"
          onPress={() => void shareFile(file.path, file.name)}
        />
        <Button
          label={t('result.saveToDevice')}
          icon="download-outline"
          variant="secondary"
          onPress={() => void handleSave()}
        />
        <Button
          label={t('common.done')}
          variant="ghost"
          onPress={() => router.replace('/(tabs)')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, justifyContent: 'space-between' },
  card: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '800' },
  name: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  meta: { fontSize: 14 },
  savings: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  actions: { gap: spacing.sm, paddingBottom: spacing.lg },
});
