import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEVIATION_REASONS } from '../data/defaultData';
import { useTheme } from '../contexts/ThemeContext';
import { formatMinutes } from '../utils/helpers';

export default function DeviationModal({ visible, block, onSelectReason, onClose }) {
  const { colors } = useTheme();
  if (!block) return null;

  const diff = (Number(block.actual_minutes) || 0) - (Number(block.planned_minutes) || 0);
  const diffText = diff > 0 ? `+${formatMinutes(diff)} além do previsto` : `${formatMinutes(Math.abs(diff))} abaixo do previsto`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.header}>
            <Ionicons name="alert-circle-outline" size={24} color={colors.primary} />
            <Text style={[styles.title, { color: colors.textPrimary }]}>O que causou o desvio?</Text>
          </View>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{block.title}</Text> ficou{' '}
            <Text style={{ color: diff > 0 ? colors.danger : colors.success, fontWeight: '700' }}>
              {diffText}
            </Text>
            . Marque em 1 toque para alimentar seu diagnóstico:
          </Text>

          <View style={styles.chips}>
            {DEVIATION_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason}
                activeOpacity={0.8}
                onPress={() => onSelectReason(block.id, reason)}
                style={[styles.chip, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Text style={[styles.chipText, { color: colors.textPrimary }]}>{reason}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={onClose} style={styles.skipBtn}>
            <Text style={[styles.skipText, { color: colors.textSecondary }]}>Pular agora</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 20, marginBottom: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  skipBtn: { marginTop: 18, alignItems: 'center' },
  skipText: { fontSize: 13, fontWeight: '600' },
});