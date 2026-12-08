import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export default function SyncErrorNotice({ message }) {
  const { colors, fs } = useTheme();
  if (!message) return null;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: `${colors.warning}18`, borderColor: `${colors.warning}66` },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={18} color={colors.warning} />
      <Text style={[styles.message, { color: colors.textPrimary, fontSize: fs(12) }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  message: { flex: 1, lineHeight: 18 },
});
