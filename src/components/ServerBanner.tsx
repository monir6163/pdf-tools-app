import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { getApiBaseUrl } from '@/core/api/client';
import { useSettings } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

import { Button } from './Button';

export function ServerBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  // Re-render when user edits apiBaseUrl in Settings
  useSettings((s) => s.apiBaseUrl);
  if (getApiBaseUrl()) return null;

  return (
    <View style={[styles.box, { backgroundColor: colors.surfaceAlt, borderColor: colors.warning }]}>
      <View style={styles.row}>
        <Ionicons name="cloud-offline-outline" size={20} color={colors.warning} />
        <Text style={[styles.text, { color: colors.text }]}>{t('cloud.setupHint')}</Text>
      </View>
      <Button
        label={t('cloud.openSettings')}
        icon="settings-outline"
        variant="secondary"
        onPress={() => router.navigate('/(tabs)/settings')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, fontSize: 13, lineHeight: 19 },
});
