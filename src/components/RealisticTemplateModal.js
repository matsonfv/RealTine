import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatFriendlyDate, formatMinutes } from '../utils/helpers';
import CustomButton from './CustomButton';

export default function RealisticTemplateModal({
  visible,
  targetDate,
  templateItems = [],
  onApply,
  onClose,
}) {
  const { colors, fs } = useTheme();
  const [applying, setApplying] = useState(false);

  const totalMins = templateItems.reduce((sum, i) => sum + i.plannedMinutes, 0);

  async function handleApply() {
    setApplying(true);
    await onApply(templateItems);
    setApplying(false);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(17) }]}>
                Dia Ideal Realista
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.desc, { color: colors.textSecondary, fontSize: fs(13) }]}>
            Montado automaticamente com a duração média real dos seus últimos 7 dias — cabendo no seu limite diário ({formatMinutes(totalMins)}).
          </Text>

          {templateItems.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary, fontSize: fs(13), textAlign: 'center', lineHeight: 20 }}>
                Registre o tempo real de algumas atividades nos últimos dias para o app aprender sua rotina e montar esse modelo automático.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
              {templateItems.map((item, idx) => (
                <View
                  key={`${item.title}_${idx}`}
                  style={[styles.itemRow, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  <View style={[styles.colorDot, { backgroundColor: item.categoryColor }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(14) }}>
                      {item.title}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: fs(12) }}>
                      {item.plannedStart} • {item.category} • baseado em {item.occurrences}x
                    </Text>
                  </View>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(13) }}>
                    {formatMinutes(item.plannedMinutes)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}

          {templateItems.length > 0 ? (
            <CustomButton
              title={`Aplicar em ${formatFriendlyDate(targetDate)}`}
              onPress={handleApply}
              loading={applying}
            />
          ) : (
            <CustomButton title="Entendi" variant="outline" onPress={onClose} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  card: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, borderWidth: 1, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '800' },
  desc: { lineHeight: 20 },
  emptyBox: { padding: 18, borderRadius: 12, borderWidth: 1 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
});