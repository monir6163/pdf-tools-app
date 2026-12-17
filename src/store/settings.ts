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
  /** Optional FastAPI backend URL for server-side PDF tools (e.g. http://192.168.1.5:8000). */
  apiBaseUrl: string;
  apiKey: string;
  setTheme: (t: ThemePref) => void;
  setLanguage: (l: string | null) => void;
  setDefaultQuality: (q: Quality) => void;
  setAutoDeleteTemp: (v: boolean) => void;
  setAnalyticsConsent: (v: boolean) => void;
  completeOnboarding: () => void;
  incrementCompletedTasks: () => void;
  setPlan: (p: Plan) => void;
  setApiBaseUrl: (url: string) => void;
  setApiKey: (key: string) => void;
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
      apiBaseUrl: '',
      apiKey: '',
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setDefaultQuality: (defaultQuality) => set({ defaultQuality }),
      setAutoDeleteTemp: (autoDeleteTemp) => set({ autoDeleteTemp }),
      setAnalyticsConsent: (analyticsConsent) => set({ analyticsConsent }),
      completeOnboarding: () => set({ onboardingDone: true }),
      incrementCompletedTasks: () => set((s) => ({ completedTasks: s.completedTasks + 1 })),
      setPlan: (plan) => set({ plan }),
      setApiBaseUrl: (apiBaseUrl) => set({ apiBaseUrl }),
      setApiKey: (apiKey) => set({ apiKey }),
    }),
    {
      name: 'settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({
        theme,
        language,
        defaultQuality,
        autoDeleteTemp,
        analyticsConsent,
        onboardingDone,
        completedTasks,
        plan,
        apiBaseUrl,
        apiKey,
      }) => ({
        theme,
        language,
        defaultQuality,
        autoDeleteTemp,
        analyticsConsent,
        onboardingDone,
        completedTasks,
        plan,
        apiBaseUrl,
        apiKey,
      }),
    },
  ),
);
