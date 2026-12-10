import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

const { width, height } = Dimensions.get('window');
const MAX_SCALE = Math.ceil((Math.hypot(width, height) / 24) * 1.2);

export default function SplashIntro({ onFinish }) {
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [logoScale] = useState(() => new Animated.Value(0.84));
  const [logoTranslateY] = useState(() => new Animated.Value(14));

  const [dotOpacity] = useState(() => new Animated.Value(0));
  const [dotScale] = useState(() => new Animated.Value(0.1));

  useEffect(() => {
    let animation = null;

    // Aguarda o primeiro frame real do Android para nao "cortar" o inicio da animacao
    const frameId = requestAnimationFrame(() => {
      animation = Animated.sequence([
        // Passo 1: 0.5s de tela preta pura
        Animated.delay(500),

        // Passo 2: 2.0s de "RealTine" surgindo das sombras
        Animated.parallel([
          Animated.timing(logoOpacity, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(logoScale, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(logoTranslateY, {
            toValue: 0,
            duration: 2000,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),

        // Passo 3: 0.5s — ponto laranja no centro se expande ate preencher toda a tela
        Animated.parallel([
          Animated.timing(dotOpacity, {
            toValue: 1,
            duration: 60,
            useNativeDriver: true,
          }),
          Animated.timing(dotScale, {
            toValue: MAX_SCALE,
            duration: 440,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]);

      animation.start(({ finished }) => {
        if (finished) {
          onFinish?.();
        }
      });
    });

    return () => {
      cancelAnimationFrame(frameId);
      animation?.stop();
    };
  }, [dotOpacity, dotScale, logoOpacity, logoScale, logoTranslateY, onFinish]);

  return (
    <View style={styles.container}>
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }, { translateY: logoTranslateY }],
        }}
      >
        <Animated.Text style={styles.logo}>
          Real<Animated.Text style={styles.logoOrange}>Tine</Animated.Text>
        </Animated.Text>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.orangeDot,
          {
            opacity: dotOpacity,
            transform: [{ scale: dotScale }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    color: '#F8FAFC',
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1.2,
    textShadowColor: 'rgba(255, 107, 0, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  logoOrange: {
    color: '#FF6B00',
  },
  orangeDot: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF6B00',
  },
});