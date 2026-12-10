import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import TineAvatar from './TineAvatar';

export default function TineFloatingButton({ onPress }) {
  const { colors } = useTheme();
  const [pressScale] = useState(() => new Animated.Value(1));
  const [wave1] = useState(() => new Animated.Value(0));
  const [wave2] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const createWave = (anim, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 2100,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const loop1 = createWave(wave1, 0);
    const loop2 = createWave(wave2, 1050);

    loop1.start();
    loop2.start();
    return () => {
      loop1.stop();
      loop2.stop();
    };
  }, [wave1, wave2]);

  const makeWaveStyle = (anim) => ({
    borderColor: colors.primary,
    opacity: anim.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }),
    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.58] }) }],
  });

  function handlePressIn() {
    Animated.spring(pressScale, { toValue: 0.88, friction: 4, useNativeDriver: true }).start();
  }

  function handlePressOut() {
    Animated.spring(pressScale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
  }

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      {/* Ondas concentricas irradiando a partir do botao */}
      <Animated.View pointerEvents="none" style={[styles.waveRing, makeWaveStyle(wave1)]} />
      <Animated.View pointerEvents="none" style={[styles.waveRing, makeWaveStyle(wave2)]} />

      <Animated.View style={{ transform: [{ scale: pressScale }] }}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={onPress}
          style={[
            styles.fab,
            {
              backgroundColor: colors.surface,
              borderColor: colors.primary,
            },
          ]}
          accessibilityLabel="Conversar com a Tine"
        >
          <TineAvatar size={46} showBorder={false} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 18,
    bottom: 84,
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveRing: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 6,
  },
});