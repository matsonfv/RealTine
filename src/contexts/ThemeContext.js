import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/colors';
import { useAuth } from './AuthContext';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

export const THEME_PRESETS = [
  { name: 'RealTine Neon', hex: '#FF6B00' },
  { name: 'Roxo Cyber', hex: '#A855F7' },
  { name: 'Esmeralda', hex: '#10B981' },
  { name: 'Azul Elétrico', hex: '#3B82F6' },
  { name: 'Carmesim', hex: '#F43F5E' },
  { name: 'Âmbar Ouro', hex: '#F59E0B' },
];

export const AVATAR_ICONS = [
  'person-circle-outline',
  'rocket-outline',
  'flash-outline',
  'flame-outline',
  'planet-outline',
  'diamond-outline',
  'code-slash-outline',
  'headset-outline',
];

export const FONT_SCALE_OPTIONS = [
  { label: 'Padrão', value: 1.0 },
  { label: 'Média', value: 1.15 },
  { label: 'Grande', value: 1.3 },
];

const ThemeContext = createContext({});

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [accentColor, setAccentColor] = useState(COLORS.primary);
  const [avatar, setAvatar] = useState({ type: 'icon', value: 'person-circle-outline' });
  const [fontScale, setFontScale] = useState(1.0);

  const prefsKey = user?.id ? `@realtine:prefs:${user.id}` : '@realtine:prefs:guest';

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const raw = await AsyncStorage.getItem(prefsKey);
        if (raw && active) {
          const parsed = JSON.parse(raw);
          if (parsed.accentColor) setAccentColor(parsed.accentColor);
          if (parsed.avatar) setAvatar(parsed.avatar);
          if (parsed.fontScale) setFontScale(Number(parsed.fontScale));
        } else if (active) {
          setAccentColor(COLORS.primary);
          setAvatar({ type: 'icon', value: 'person-circle-outline' });
          setFontScale(1.0);
        }

        if (user?.id && isSupabaseConfigured && supabase) {
          const { data } = await supabase
            .from('profiles')
            .select('accent_color, avatar_type, avatar_value, font_scale')
            .eq('id', user.id)
            .single();

          if (data && active) {
            const nextColor = data.accent_color || COLORS.primary;
            const nextAvatar = {
              type: data.avatar_type || 'icon',
              value: data.avatar_value || 'person-circle-outline',
            };
            const nextScale = Number(data.font_scale) || 1.0;

            setAccentColor(nextColor);
            setAvatar(nextAvatar);
            setFontScale(nextScale);
            await AsyncStorage.setItem(
              prefsKey,
              JSON.stringify({ accentColor: nextColor, avatar: nextAvatar, fontScale: nextScale })
            );
          }
        }
      } catch (err) {
        console.error('Erro ao carregar preferências de tema:', err);
      }
    }

    loadPreferences();
    return () => {
      active = false;
    };
  }, [user?.id, prefsKey]);

  // Salva todas as preferencias de aparencia de uma vez (chamado pelo botao "Salvar" do Perfil)
  const saveAllPreferences = useCallback(
    async ({ nextColor = accentColor, nextAvatar = avatar, nextFontScale = fontScale }) => {
      setAccentColor(nextColor);
      setAvatar(nextAvatar);
      setFontScale(nextFontScale);

      await AsyncStorage.setItem(
        prefsKey,
        JSON.stringify({ accentColor: nextColor, avatar: nextAvatar, fontScale: nextFontScale })
      );

      if (user?.id && isSupabaseConfigured && supabase) {
        await supabase
          .from('profiles')
          .update({
            accent_color: nextColor,
            avatar_type: nextAvatar.type,
            avatar_value: nextAvatar.value,
            font_scale: nextFontScale,
          })
          .eq('id', user.id);
      }
    },
    [accentColor, avatar, fontScale, prefsKey, user?.id]
  );

  // Helper global para escalar qualquer tamanho de fonte proporcionalmente
  const fs = useCallback((baseSize) => Math.round(baseSize * fontScale), [fontScale]);

  const colors = { ...COLORS, primary: accentColor };

  return (
    <ThemeContext.Provider
      value={{
        colors,
        accentColor,
        avatar,
        fontScale,
        fs,
        saveAllPreferences,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);