import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../contexts/ThemeContext';

const { width, height } = Dimensions.get('window');
const BEAM_WIDTH = Math.round(width * 1.45);
const BEAM_HEIGHT = Math.round(height * 0.62);

export default function TechGridBackground() {
  const { colors } = useTheme();
  const [breath] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [breath]);

  // Movimento sutil de respiracao no foco de luz do topo
  const beamOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.48, 0.96] });
  const beamScale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.07] });
  const coreOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.85] });

  return (
    <View style={styles.root} pointerEvents="none">
      {/* 1. Grade pontilhada minimalista cobrindo 100% da tela */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="dotGrid" width="26" height="26" patternUnits="userSpaceOnUse">
            <Circle cx="2" cy="2" r="1.15" fill="#F8FAFC" fillOpacity="0.14" />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#dotGrid)" />
      </Svg>

      {/* 2. Vinheta suave para os pontinhos sumirem gradualmente na base */}
      <LinearGradient
        colors={['rgba(8, 9, 12, 0.15)', 'rgba(8, 9, 12, 0.55)', '#08090C']}
        locations={[0, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* 3. Feixe de luz principal no topo respirando suavemente */}
      <Animated.View
        style={[
          styles.beamWrap,
          {
            opacity: beamOpacity,
            transform: [{ scale: beamScale }],
          },
        ]}
      >
        <Svg width={BEAM_WIDTH} height={BEAM_HEIGHT}>
          <Defs>
            <RadialGradient id="topSpotlight" cx="50%" cy="22%" rx="50%" ry="52%">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.72" />
              <Stop offset="34%" stopColor={colors.primary} stopOpacity="0.28" />
              <Stop offset="68%" stopColor={colors.primary} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={BEAM_WIDTH} height={BEAM_HEIGHT} fill="url(#topSpotlight)" />
        </Svg>
      </Animated.View>

      {/* 4. Ponto central de brilho na borda superior da tela */}
      <Animated.View style={[styles.topEdgeLight, { opacity: coreOpacity }]}>
        <LinearGradient
          colors={['transparent', colors.primary, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.topEdgeLine}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#08090C',
    overflow: 'hidden',
  },
  beamWrap: {
    position: 'absolute',
    top: -height * 0.08,
    alignSelf: 'center',
    alignItems: 'center',
  },
  topEdgeLight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  topEdgeLine: {
    width: '68%',
    height: 2,
    borderRadius: 99,
  },
});