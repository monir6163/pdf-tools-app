import { useColorScheme } from 'react-native';

import { useSettings } from '@/store/settings';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  danger: string;
  success: string;
  warning: string;
  overlay: string;
}

// Colors chosen for ≥ 4.5:1 contrast of text on background/surface.
const light: Palette = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F6',
  border: '#D9DCE5',
  text: '#14161C',
  textMuted: '#555B6B',
  primary: '#D6302F',
  primaryText: '#FFFFFF',
  danger: '#B3261E',
  success: '#1E7A3C',
  warning: '#8A5300',
  overlay: 'rgba(0,0,0,0.45)',
};

const dark: Palette = {
  background: '#0F1115',
  surface: '#1A1D24',
  surfaceAlt: '#242833',
  border: '#343947',
  text: '#F2F3F7',
  textMuted: '#A8AEBD',
  primary: '#FF6B66',
  primaryText: '#1A0A0A',
  danger: '#FF8A80',
  success: '#6FD08C',
  warning: '#FFC266',
  overlay: 'rgba(0,0,0,0.6)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Minimum touch target in dp/pt (accessibility requirement). */
export const MIN_TOUCH = 44;

export const toolColors = {
  imageToPdf: '#E8590C',
  pdfToImage: '#2B8A3E',
  merge: '#1971C2',
  split: '#7048E8',
  compress: '#C2255C',
  scan: '#0B7285',
  edit: '#D9480F',
  textToPdf: '#0CA678',
  htmlToPdf: '#F08C00',
  crop: '#9C36B5',
  repair: '#5C940D',
  sign: '#1864AB',
  redact: '#343A40',
  forms: '#862E9C',
  compare: '#364FC7',
} as const;

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  const scheme = pref === 'system' ? (system ?? 'light') : pref;
  return { scheme, colors: scheme === 'dark' ? dark : light };
}
