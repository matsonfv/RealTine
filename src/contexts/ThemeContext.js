import React, { createContext, useContext, useEffect, useState } from 'react';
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

const ThemeContext = createContext({});

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [accentColor, setAccentColor] = useState(COLORS.primary);
  const [avatar, setAvatar] = useState({ type: 'icon', value: 'person-circle-outline' });

  const prefsKey = user?.id ? `@realtine:prefs:${user.id}` : '@realtine:prefs:guest';

  // Carrega preferencias do AsyncStorage e depois sincroniza com Supabase
  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const raw = await AsyncStorage.getItem(prefsKey);
        if (raw && active) {
          const parsed = JSON.parse(raw);
          if (parsed.accentColor) setAccentColor(parsed.accentColor);
          if (parsed.avatar) setAvatar(parsed.avatar);
        } else if (active) {
          setAccentColor(COLORS.primary);
          setAvatar({ type: 'icon', value: 'person-circle-outline' });
        }

        if (user?.id && isSupabaseConfigured && supabase) {
          const { data } = await supabase
            .from('profiles')
            .select('accent_color, avatar_type, avatar_value')
            .eq('id', user.id)
            .single();

          if (data && active) {
            const nextColor = data.accent_color || COLORS.primary;
            const nextAvatar = {
              type: data.avatar_type || 'icon',
              value: data.avatar_value || 'person-circle-outline',
            };
            setAccentColor(nextColor);
            setAvatar(nextAvatar);
            await AsyncStorage.setItem(
              prefsKey,
              JSON.stringify({ accentColor: nextColor, avatar: nextAvatar })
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

  async function savePreferences(nextColor, nextAvatar) {
    setAccentColor(nextColor);
    setAvatar(nextAvatar);
    await AsyncStorage.setItem(
      prefsKey,
      JSON.stringify({ accentColor: nextColor, avatar: nextAvatar })
    );

    if (user?.id && isSupabaseConfigured && supabase) {
      await supabase
        .from('profiles')
        .update({
          accent_color: nextColor,
          avatar_type: nextAvatar.type,
          avatar_value: nextAvatar.value,
        })
        .eq('id', user.id);
    }
  }

  async function changeAccentColor(hex) {
    await savePreferences(hex, avatar);
  }

  async function changeAvatar(type, value) {
    await savePreferences(accentColor, { type, value });
  }

  const colors = {
    ...COLORS,
    primary: accentColor,
  };

  return (
    <ThemeContext.Provider
      value={{
        colors,
        accentColor,
        avatar,
        changeAccentColor,
        changeAvatar,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);