import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Appearance, Text, View, useColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Palette = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  primary: string;
  primaryDark: string;
  primarySolid: string;
  onPrimary: string;
  onPrimaryMuted: string;
  ink: string;
  muted: string;
  placeholder: string;
  line: string;
  green: string;
  amber: string;
  red: string;
  lilac: string;
  successBg: string;
  warningBg: string;
  dangerBg: string;
  glowPurple: string;
  glowGreen: string;
  artPink: string;
  backdrop: string;
  shadow: string;
};

export const LIGHT_PALETTE: Palette = {
  bg: '#F7F7FF', surface: '#FFFFFF', surfaceRaised: '#F0EFF8',
  primary: '#6558E8', primaryDark: '#4338B8', primarySolid: '#6558E8',
  onPrimary: '#FFFFFF', onPrimaryMuted: '#EFECFF',
  ink: '#20213A', muted: '#6A6C82', placeholder: '#77798F', line: '#E7E6F1',
  green: '#147D59', amber: '#976013', red: '#BE3652', lilac: '#EAE6FF',
  successBg: '#E2F7F0', warningBg: '#FFF4DD', dangerBg: '#FFEBEF',
  glowPurple: '#E9E4FF', glowGreen: '#E4F7F0', artPink: '#FFE7EF',
  backdrop: '#17162E88', shadow: '#29264C',
};

export const DARK_PALETTE: Palette = {
  bg: '#10111B', surface: '#1B1D2C', surfaceRaised: '#25283B',
  primary: '#AC9FFF', primaryDark: '#C5BBFF', primarySolid: '#6558E8',
  onPrimary: '#FFFFFF', onPrimaryMuted: '#EFECFF',
  ink: '#F4F2FF', muted: '#AFB1C8', placeholder: '#9598B2', line: '#35384E',
  green: '#64DBAF', amber: '#F2C46D', red: '#FF8BA0', lilac: '#30294F',
  successBg: '#193B32', warningBg: '#3A3020', dangerBg: '#422431',
  glowPurple: '#27213F', glowGreen: '#17302D', artPink: '#442638',
  backdrop: '#03040BD9', shadow: '#000000',
};

type ThemeContextValue = {
  colors: Palette;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_KEY = '@splitsubs/appearance/v1';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, updateMode] = useState<ThemeMode>('system');
  const [hydrated, setHydrated] = useState(false);
  const writes = useRef(Promise.resolve());
  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY)
      .then(saved => {
        if (active && (saved === 'light' || saved === 'dark' || saved === 'system')) updateMode(saved);
      })
      .catch(() => {
        if (active) Alert.alert('Apariencia', 'No pudimos recuperar el tema guardado. Puedes volver a elegirlo en Perfil.');
      })
      .finally(() => { if (active) setHydrated(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (hydrated && typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
    }
  }, [mode, hydrated]);

  useEffect(() => () => {
    if (typeof Appearance.setColorScheme === 'function') Appearance.setColorScheme('unspecified');
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    updateMode(nextMode);
    // Keep rapid changes in order so the last selection survives a restart.
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(THEME_KEY, nextMode))
      .catch(() => Alert.alert('Apariencia', 'El tema cambió, pero no pudimos guardarlo para la próxima vez.'));
  }, []);

  const value = useMemo(() => ({ colors, isDark, mode, setMode }), [colors, isDark, mode, setMode]);

  return <ThemeContext.Provider value={value}>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    {hydrated ? children : <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '800' }}>SplitSubs</Text>
      <Text style={{ color: colors.muted, marginTop: 12 }}>Preparando tu espacio…</Text>
    </View>}
  </ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used within ThemeProvider');
  return theme;
}
