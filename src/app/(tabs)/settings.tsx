import Constants from 'expo-constants';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { clearCache } from '@/core/storage/tempManager';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { useSettings, type Quality, type ThemePref } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const theme = useSettings((s) => s.theme);
  const language = useSettings((s) => s.language);
  const defaultQuality = useSettings((s) => s.defaultQuality);
  const autoDeleteTemp = useSettings((s) => s.autoDeleteTemp);
  const analyticsConsent = useSettings((s) => s.analyticsConsent);
  const plan = useSettings((s) => s.plan);

  const setTheme = useSettings((s) => s.setTheme);
  const setLanguage = useSettings((s) => s.setLanguage);
  const setDefaultQuality = useSettings((s) => s.setDefaultQuality);
  const setAutoDeleteTemp = useSettings((s) => s.setAutoDeleteTemp);
  const setAnalyticsConsent = useSettings((s) => s.setAnalyticsConsent);
  const setPlan = useSettings((s) => s.setPlan);

  const version = Constants.expoConfig?.version ?? '1.0.0';

  const handleClearCache = () => {
    clearCache();
    Alert.alert(t('settings.clearCache'), t('settings.cacheCleared'));
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.appearance')}
        </Text>
        <ChipGroup<ThemePref>
          label={t('settings.theme')}
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: t('settings.themes.system') },
            { value: 'light', label: t('settings.themes.light') },
            { value: 'dark', label: t('settings.themes.dark') },
          ]}
        />
        <ChipGroup<string>
          label={t('settings.language')}
          value={language ?? 'system'}
          onChange={(val) => setLanguage(val === 'system' ? null : val)}
          options={[
            { value: 'system', label: t('settings.systemLanguage') },
            ...SUPPORTED_LANGUAGES.map((l) => ({ value: l.code, label: l.label })),
          ]}
        />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('settings.defaults')}</Text>
        <ChipGroup<Quality>
          label={t('settings.defaultQuality')}
          value={defaultQuality}
          onChange={setDefaultQuality}
          options={[
            { value: 'original', label: t('imageToPdf.qualities.original') },
            { value: 'high', label: t('imageToPdf.qualities.high') },
            { value: 'medium', label: t('imageToPdf.qualities.medium') },
          ]}
        />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('settings.storage')}</Text>
        <View style={styles.switchRow}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>{t('settings.autoDelete')}</Text>
          <Switch value={autoDeleteTemp} onValueChange={setAutoDeleteTemp} />
        </View>
        <Button
          label={t('settings.clearCache')}
          icon="trash-bin-outline"
          variant="secondary"
          onPress={handleClearCache}
        />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('settings.privacy')}</Text>
        <View style={styles.switchRow}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>{t('settings.analytics')}</Text>
          <Switch value={analyticsConsent} onValueChange={setAnalyticsConsent} />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('settings.plan')}</Text>
        <Text style={[styles.planText, { color: colors.textMuted }]}>
          {plan === 'pro' ? t('settings.planPro') : t('settings.planFree')}
        </Text>
        {__DEV__ ? (
          <View style={styles.switchRow}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              {t('settings.devTogglePro')}
            </Text>
            <Switch
              value={plan === 'pro'}
              onValueChange={(v) => setPlan(v ? 'pro' : 'free')}
            />
          </View>
        ) : null}
      </View>

      <Text style={[styles.version, { color: colors.textMuted }]}>
        {t('settings.version', { version })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowLabel: { flex: 1, fontSize: 15 },
  planText: { fontSize: 14 },
  version: { fontSize: 12, textAlign: 'center', marginTop: spacing.sm },
});
