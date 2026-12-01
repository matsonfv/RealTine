import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

// Botao flutuante (FAB) da agente de IA Tine posicionado no canto inferior direito
export default function TineFloatingButton({ onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.fab}
      accessibilityLabel="Abrir assistente Tine"
    >
      <Ionicons name="sparkles" size={20} color={COLORS.textPrimary} />
      <Text style={styles.label}>Tine</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 84, // Posicionado confortavelmente acima da barra de abas inferiores
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 99,
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  label: {
    color: COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
});