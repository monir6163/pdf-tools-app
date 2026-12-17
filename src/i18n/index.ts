import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import bn from './locales/bn';
import en from './locales/en';
import es from './locales/es';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'bn', label: 'বাংলা' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export function deviceLanguage(): LanguageCode {
  const supported = SUPPORTED_LANGUAGES.map((l) => l.code) as string[];
  for (const loc of getLocales()) {
    if (loc.languageCode && supported.includes(loc.languageCode)) {
      return loc.languageCode as LanguageCode;
    }
  }
  return 'en';
}

export function resolveLanguage(pref: string | null): LanguageCode {
  const supported = SUPPORTED_LANGUAGES.map((l) => l.code) as string[];
  return pref && supported.includes(pref) ? (pref as LanguageCode) : deviceLanguage();
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
    bn: { translation: bn },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
