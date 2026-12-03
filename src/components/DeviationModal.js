import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEVIATION_REASONS, ENERGY_LEVELS, MOOD_TAGS } from '../data/defaultData';
import { useTheme } from '../contexts/ThemeContext';
import { formatMinutes, getBlockDivergence } from '../utils/helpers';
import CustomButton from './CustomButton';

export default function DeviationModal({ visible, block, onSaveCheckin, onClose }) {
  const { colors, fs } = useTheme();
  const [energy, setEnergy] = useState(null);
  const [mood, setMood] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (block) {
      setEnergy(block.energy_level || null);
      setMood(block.mood_tag || '');
      setReason(block.deviation_reason || '');
    }
  }, [block]);

  if (!block) return null;

  const divergence = getBlockDivergence(block);
  const diff = (Number(block.actual_minutes) || 0) - (Number(block.planned_minutes) || 0);
  const diffText =
    diff > 0
      ? `${formatMinutes(diff)} a mais que o previsto`
      : diff < 0
      ? `${formatMinutes(Math.abs(diff))} mais rápido que o previsto`
      : 'exatamente no tempo previsto';

  function handleConfirm() {
    onSaveCheckin(block.id, {
      energy_level: energy,
      mood_tag: mood || null,
      deviation_reason: reason || null,
    });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            <View style={styles.header}>
              <Ionicons name="checkmark-done-circle-outline" size={24} color={colors.primary} />
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(18) }]}>
                Check-in rápido
              </Text>
            </View>

            <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fs(13) }]}>
              <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{block.title}</Text> ficou{' '}
              <Text
                style={{
                  color: diff > 0 ? colors.danger : colors.success,
                  fontWeight: '700',
                }}
              >
                {diffText}
              </Text>
              . Como você se sentiu?
            </Text>

            {/* Seletor de Energia (1-3) */}
            <View>
              <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>
                Nível de energia depois dessa tarefa
              </Text>
              <View style={styles.energyRow}>
                {ENERGY_LEVELS.map((item) => {
                  const active = energy === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      onPress={() => setEnergy(active ? null : item.value)}
                      style={[
                        styles.energyBtn,
                        {
                          backgroundColor: active ? `${item.color}22` : colors.background,
                          borderColor: active ? item.color : colors.border,
                        },
                      ]}
                    >
                      <Ionicons name={item.icon} size={20} color={active ? item.color : colors.textSecondary} />
                      <Text
                        style={{
                          color: active ? item.color : colors.textPrimary,
                          fontWeight: '700',
                          fontSize: fs(12),
                        }}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Seletor de Humor */}
            <View>
              <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>
                Humor (opcional)
              </Text>
              <View style={styles.chips}>
                {MOOD_TAGS.map((tag) => {
                  const active = mood === tag;
                  return (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => setMood(active ? '' : tag)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? `${colors.primary}25` : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.primary : colors.textPrimary,
                          fontSize: fs(12),
                          fontWeight: '600',
                        }}
                      >
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Motivo do desvio aparece destacado quando fugiu > 15% */}
            {divergence.needsReason ? (
              <View>
                <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>
                  O que causou a diferença de tempo?
                </Text>
                <View style={styles.chips}>
                  {DEVIATION_REASONS.map((r) => {
                    const active = reason === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        onPress={() => setReason(active ? '' : r)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? `${colors.primary}25` : colors.background,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? colors.primary : colors.textPrimary,
                            fontSize: fs(12),
                            fontWeight: '600',
                          }}
                        >
                          {r}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <CustomButton title="Salvar check-in" onPress={handleConfirm} />

            <TouchableOpacity onPress={onClose} style={styles.skipBtn}>
              <Text style={{ color: colors.textSecondary, fontSize: fs(13), fontWeight: '600' }}>
                Pular agora
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 18 },
  card: { borderRadius: 18, padding: 20, borderWidth: 1, maxHeight: '86%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontWeight: '800' },
  subtitle: { lineHeight: 20 },
  label: { fontWeight: '700', marginBottom: 8 },
  energyRow: { flexDirection: 'row', gap: 8 },
  energyBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 4,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  skipBtn: { alignItems: 'center', paddingVertical: 4 },
});