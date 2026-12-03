import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

// Certifique-se de salvar a imagem gerada em: RealTine/assets/tine-avatar.png
const TINE_CHIBI_IMG = require('../../assets/tine-avatar.png');

export default function TineAvatar({ size = 28, showBorder = true }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: showBorder ? `${colors.primary}90` : 'transparent',
          borderWidth: showBorder ? 1.5 : 0,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <Image
        source={TINE_CHIBI_IMG}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});