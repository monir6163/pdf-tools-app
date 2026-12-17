import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { radius, spacing, useTheme } from '@/theme';

export default function NativeStubScreen() {
  const { tool } = useLocalSearchParams<{ tool?: 'pdfToImage' | 'compress' }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();

  const toolKey = tool === 'compress' ? 'compress' : 'pdfToImage';
  const title = t(`tools.${toolKey}.title`);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title }} />
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="construct-outline" size={48} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>{t('native.title')}</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {t('native.body', { tool: title })}
        </Text>
        <Button label={t('common.ok')} variant="secondary" onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.xl, justifyContent: 'center' },
  card: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.md,
  },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 14, textAlign: 'center', lineHeight: 22 },
});
