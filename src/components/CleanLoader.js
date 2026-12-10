import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export default function CleanLoader({
  label = 'Carregando...',
  mode = 'fullscreen', // fullscreen | overlay | inline
  size = 44,
}) {
  const { colors } = useTheme();
  const [spin] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0.88));

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.08,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.88,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [spin, pulse]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const ring = (
    <View style={styles.content}>
      <View style={[styles.ringContainer, { width: size, height: size }]}>
        <Animated.View
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: `${colors.primary}25`,
              borderTopColor: colors.primary,
              transform: [{ rotate }],
            },
          ]}
        />
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <Ionicons name="time-outline" size={Math.round(size * 0.44)} color={colors.primary} />
        </Animated.View>
      </View>
      {label ? (
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      ) : null}
    </View>
  );

  if (mode === 'inline') {
    return <View style={styles.inline}>{ring}</View>;
  }

  if (mode === 'overlay') {
    return (
      <View style={[styles.overlay, { backgroundColor: 'rgba(14, 16, 20, 0.78)' }]}>
        <View style={[styles.overlayCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {ring}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fullscreen, { backgroundColor: colors.background }]}>
      {ring}
    </View>
  );
}

const styles = StyleSheet.create({
  fullscreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  overlayCard: {
    paddingHorizontal: 28,
    paddingVertical: 22,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
  },
  inline: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 10 },
  ringContainer: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 3 },
  label: { fontSize: 13, fontWeight: '600' },
});