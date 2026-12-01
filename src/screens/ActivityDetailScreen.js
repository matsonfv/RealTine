import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoutine } from '../contexts/RoutineContext';
import { DEVIATION_REASONS } from '../data/defaultData';
import { COLORS } from '../theme/colors';
import { formatMinutes } from '../utils/helpers';
import CategoryBadge from '../components/CategoryBadge';
import CustomButton from '../components/CustomButton';

export default function ActivityDetailScreen({ route, navigation }) {
  // Recebe o parametro passado pela navegacao em pilha (Stack Navigator)
  const { blockId } = route.params;
  const { blocks, updateBlock, deleteBlock } = useRoutine();
  const block = blocks.find((b) => b.id === blockId);

  const [actualMinutes, setActualMinutes] = useState(String(block?.actual_minutes ?? 0));
  const [plannedMinutes, setPlannedMinutes] = useState(String(block?.planned_minutes ?? 0));
  const [reason, setReason] = useState(block?.deviation_reason || '');
  const [notes, setNotes] = useState(block?.notes || '');

  if (!block) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Bloco não encontrado.</Text>
      </View>
    );
  }

  async function handleUpdate() {
    await updateBlock(block.id, {
      planned_minutes: Number(plannedMinutes) || 0,
      actual_minutes: Number(actualMinutes) || 0,
      deviation_reason: reason || null,
      notes: notes.trim(),
      status: Number(actualMinutes) > 0 && block.status === 'planned' ? 'completed' : block.status,
    });
    navigation.goBack();
  }

  function handleDelete() {
    Alert.alert('Excluir bloco', 'Deseja remover este registro permanentemente?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await deleteBlock(block.id);
          navigation.goBack();
        },
      },
    ]);
  }

  const diff = (Number(actualMinutes) || 0) - (Number(plannedMinutes) || 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <CategoryBadge label={block.category} color={block.category_color} />
      <Text style={styles.title}>{block.title}</Text>
      <Text style={styles.meta}>
        Início: {block.planned_start} • Diferença atual:{' '}
        {diff === 0 ? 'Exato' : diff > 0 ? `+${formatMinutes(diff)}` : `-${formatMinutes(Math.abs(diff))}`}
      </Text>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Tempo Planejado (min)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={plannedMinutes}
            onChangeText={setPlannedMinutes}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Tempo Real (min)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={actualMinutes}
            onChangeText={setActualMinutes}
          />
        </View>
      </View>

      <Text style={styles.label}>Motivo do desvio (1 toque)</Text>
      <View style={styles.chipsWrap}>
        {DEVIATION_REASONS.map((item) => {
          const active = reason === item;
          return (
            <TouchableOpacity
              key={item}
              onPress={() => setReason(active ? '' : item)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>Anotações</Text>
      <TextInput
        style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
        multiline
        value={notes}
        onChangeText={setNotes}
        placeholder="O que aconteceu nesse bloco?"
        placeholderTextColor={COLORS.textSecondary}
      />

      <CustomButton title="Salvar alterações" onPress={handleUpdate} style={{ marginTop: 12 }} />
      <CustomButton
        title="Excluir registro"
        variant="danger"
        onPress={handleDelete}
        style={{ marginTop: 10 }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: 20, gap: 12 },
  notFound: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
  notFoundText: { color: COLORS.textSecondary, fontSize: 16 },
  title: { color: COLORS.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 6 },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 12 },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 6 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 15,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: `${COLORS.primary}25` },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: COLORS.primary },
});