import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

const PHRASES = [
  'Sua rotina de verdade, sem filtro.',
  'Menos culpa na lista, mais clareza no dia.',
  'Veja pra onde seu tempo realmente vai.',
  'Planeje pra vida real, não pra um robô.',
  'Pequenos ajustes hoje mudam sua semana.',
];

export default function MotivationalCarousel({ intervalMs = 3600 }) {
  const { colors, fs } = useTheme();
  const [index, setIndex] = useState(0);
  const translateX = useRef(new Animated.Value(28)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    translateX.setValue(28);
    opacity.setValue(0);

    const enterAnim = Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 460,
        useNativeDriver: true,
      }),
    ]);

    enterAnim.start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: -28,
          duration: 420,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 380,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setIndex((prev) => (prev + 1) % PHRASES.length);
      });
    }, intervalMs);

    return () => {
      clearTimeout(timer);
      enterAnim.stop();
    };
  }, [index, intervalMs, opacity, translateX]);

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: 'rgba(10, 12, 16, 0.78)',
          borderColor: `${colors.primary}66`,
        },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: colors.primary }]} />
      <View style={styles.textClip}>
        <Animated.Text
          numberOfLines={1}
          style={[
            styles.phrase,
            {
              fontSize: fs(14),
              color: '#F8FAFC',
              opacity,
              transform: [{ translateX }],
            },
          ]}
        >
          {PHRASES[index]}
        </Animated.Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 10,
    gap: 10,
  },
  accentBar: {
    width: 3,
    height: 18,
    borderRadius: 2,
  },
  textClip: {
    flex: 1,
    overflow: 'hidden',
  },
  phrase: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});