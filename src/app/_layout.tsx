import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useFileIndex } from '@/core/storage/fileIndex';
import { cleanAllTemp, ensureAppDirs } from '@/core/storage/tempManager';
import i18n, { resolveLanguage } from '@/i18n';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const segments = useSegments();

  const language = useSettings((s) => s.language);
  const autoDeleteTemp = useSettings((s) => s.autoDeleteTemp);
  const onboardingDone = useSettings((s) => s.onboardingDone);
  const reconcile = useFileIndex((s) => s.reconcile);
  const [hydrated, setHydrated] = useState(useSettings.persist.hasHydrated());

  useEffect(() => {
    const unsub = useSettings.persist.onFinishHydration(() => setHydrated(true));
    if (useSettings.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);

  useEffect(() => {
    ensureAppDirs();
    if (autoDeleteTemp) cleanAllTemp();
    reconcile();
  }, [autoDeleteTemp, reconcile]);

  useEffect(() => {
    void i18n.changeLanguage(resolveLanguage(language));
  }, [language]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  useEffect(() => {
    if (!hydrated) return;
    const onOnboarding = segments[0] === 'onboarding';
    if (!onboardingDone && !onOnboarding) {
      router.replace('/onboarding');
    }
  }, [hydrated, onboardingDone, segments, router]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen
            name="result"
            options={{ title: t('result.success'), headerBackVisible: false }}
          />
          <Stack.Screen
            name="tools/image-to-pdf"
            options={{ title: t('tools.imageToPdf.title') }}
          />
          <Stack.Screen name="tools/merge" options={{ title: t('tools.merge.title') }} />
          <Stack.Screen name="tools/split" options={{ title: t('tools.split.title') }} />
          <Stack.Screen name="tools/compress" options={{ title: t('tools.compress.title') }} />
          <Stack.Screen name="tools/pdf-to-image" options={{ title: t('tools.pdfToImage.title') }} />
          <Stack.Screen name="tools/edit" options={{ title: t('tools.edit.title') }} />
          <Stack.Screen name="tools/text-to-pdf" options={{ title: t('tools.textToPdf.title') }} />
          <Stack.Screen name="tools/html-to-pdf" options={{ title: t('tools.htmlToPdf.title') }} />
          <Stack.Screen name="tools/crop" options={{ title: t('tools.crop.title') }} />
          <Stack.Screen name="tools/repair" options={{ title: t('tools.repair.title') }} />
          <Stack.Screen name="tools/sign" options={{ title: t('tools.sign.title') }} />
          <Stack.Screen name="tools/redact" options={{ title: t('tools.redact.title') }} />
          <Stack.Screen name="tools/forms" options={{ title: t('tools.forms.title') }} />
          <Stack.Screen name="tools/compare" options={{ title: t('tools.compare.title') }} />
          <Stack.Screen name="tools/cloud-security" options={{ title: '' }} />
          <Stack.Screen name="tools/cloud-convert" options={{ title: '' }} />
          <Stack.Screen name="tools/cloud-ai" options={{ title: '' }} />
          <Stack.Screen name="tools/native-stub" options={{ title: '' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
