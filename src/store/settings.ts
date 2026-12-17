import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Plan } from '@/core/limits';

export type ThemePref = 'system' | 'light' | 'dark';
export type Quality = 'original' | 'high' | 'medium';

interface SettingsState {
  theme: ThemePref;
  /** null = follow device language */
  language: string | null;
  defaultQuality: Quality;
  autoDeleteTemp: boolean;
  analyticsConsent: boolean;
  onboardingDone: boolean;
  completedTasks: number;
  /** Cached entitlement (would come from RevenueCat in production). */
  plan: Plan;
  setTheme: (t: ThemePref) => void;
  setLanguage: (l: string | null) => void;
  setDefaultQuality: (q: Quality) => void;
  setAutoDeleteTemp: (v: boolean) => void;
  setAnalyticsConsent: (v: boolean) => void;
  completeOnboarding: () => void;
  incrementCompletedTasks: () => void;
  setPlan: (p: Plan) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      language: null,
      defaultQuality: 'high',
      autoDeleteTemp: true,
      analyticsConsent: true,
      onboardingDone: false,
      completedTasks: 0,
      plan: 'free',
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setDefaultQuality: (defaultQuality) => set({ defaultQuality }),
      setAutoDeleteTemp: (autoDeleteTemp) => set({ autoDeleteTemp }),
      setAnalyticsConsent: (analyticsConsent) => set({ analyticsConsent }),
      completeOnboarding: () => set({ onboardingDone: true }),
      incrementCompletedTasks: () => set((s) => ({ completedTasks: s.completedTasks + 1 })),
      setPlan: (plan) => set({ plan }),
    }),
    {
      name: 'settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ theme, language, defaultQuality, autoDeleteTemp, analyticsConsent, onboardingDone, completedTasks, plan }) => ({
        theme,
        language,
        defaultQuality,
        autoDeleteTemp,
        analyticsConsent,
        onboardingDone,
        completedTasks,
        plan,
      }),
    },
  ),
);
