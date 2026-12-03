import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { DEVIATION_REASONS, ENERGY_LEVELS, MOOD_TAGS } from '../data/defaultData';
import { formatMinutes } from '../utils/helpers';
import CategoryBadge from '../components/CategoryBadge';
import CustomButton from '../components/CustomButton';

export default function ActivityDetailScreen({ route, navigation }) {
  const { blockId } = route.params;
  const { blocks, updateBlock, deleteBlock } = useRoutine();
  const { colors, fs } = useTheme();
  const block = blocks.find((b) => b.id === blockId);

  const [actualMinutes, setActualMinutes] = useState(String(block?.actual_minutes ?? 0));
  const [plannedMinutes, setPlannedMinutes] = useState(String(block?.planned_minutes ?? 0));
  const [reason, setReason] = useState(block?.deviation_reason || '');
  const [energy, setEnergy] = useState(block?.energy_level || null);
  const [mood, setMood] = useState(block?.mood_tag || '');
  const [isParallel, setIsParallel] = useState((block?.execution_mode || 'focused') === 'parallel');
  const [notes, setNotes] = useState(block?.notes || '');

  if (!block) {
    return (
      <View style={[styles.notFound, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textSecondary, fontSize: fs(16) }}>Atividade não encontrada.</Text>
      </View>
    );
  }

  async function handleUpdate() {
    await updateBlock(block.id, {
      planned_minutes: Number(plannedMinutes) || 0,
      actual_minutes: Number(actualMinutes) || 0,
      deviation_reason: reason || null,
      energy_level: energy,
      mood_tag: mood || null,
      execution_mode: isParallel ? 'parallel' : 'focused',
      notes: notes.trim(),
      status: Number(actualMinutes) > 0 && block.status === 'planned' ? 'completed' : block.status,
    });
    navigation.goBack();
  }

  function handleDelete() {
    Alert.alert('Excluir atividade', 'Deseja apagar este registro?', [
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
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.container}>
      <CategoryBadge label={block.category} color={block.category_color} />
      <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(23) }]}>{block.title}</Text>
      <Text style={[styles.meta, { color: colors.textSecondary, fontSize: fs(13) }]}>
        {block.date} • {block.planned_start} • Diferença:{' '}
        {diff === 0 ? 'Exato' : diff > 0 ? `+${formatMinutes(diff)}` : `-${formatMinutes(Math.abs(diff))}`}
      </Text>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Previsto (min)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(15) }]}
            keyboardType="numeric"
            value={plannedMinutes}
            onChangeText={setPlannedMinutes}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Feito (min)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(15) }]}
            keyboardType="numeric"
            value={actualMinutes}
            onChangeText={setActualMinutes}
          />
        </View>
      </View>

      <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(14) }}>
          Atividade paralela (não soma duplicado)
        </Text>
        <Switch
          value={isParallel}
          onValueChange={setIsParallel}
          trackColor={{ false: colors.border, true: colors.primary }}
        />
      </View>

      <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Energia após a tarefa</Text>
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
                  backgroundColor: active ? `${item.color}22` : colors.surface,
                  borderColor: active ? item.color : colors.border,
                },
              ]}
            >
              <Ionicons name={item.icon} size={18} color={active ? item.color : colors.textSecondary} />
              <Text style={{ color: active ? item.color : colors.textPrimary, fontSize: fs(12), fontWeight: '700' }}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Humor</Text>
      <View style={styles.chipsWrap}>
        {MOOD_TAGS.map((tag) => {
          const active = mood === tag;
          return (
            <TouchableOpacity
              key={tag}
              onPress={() => setMood(active ? '' : tag)}
              style={[
                styles.chip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                active && { borderColor: colors.primary, backgroundColor: `${colors.primary}25` },
              ]}
            >
              <Text style={{ color: active ? colors.primary : colors.textSecondary, fontSize: fs(12), fontWeight: '600' }}>
                {tag}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Motivo do desvio</Text>
      <View style={styles.chipsWrap}>
        {DEVIATION_REASONS.map((item) => {
          const active = reason === item;
          return (
            <TouchableOpacity
              key={item}
              onPress={() => setReason(active ? '' : item)}
              style={[
                styles.chip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                active && { borderColor: colors.primary, backgroundColor: `${colors.primary}25` },
              ]}
            >
              <Text style={{ color: active ? colors.primary : colors.textSecondary, fontSize: fs(12), fontWeight: '600' }}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Anotações</Text>
      <TextInput
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14), height: 86, textAlignVertical: 'top' },
        ]}
        multiline
        value={notes}
        onChangeText={setNotes}
        placeholder="O que aconteceu nesse bloco?"
        placeholderTextColor={colors.textSecondary}
      />

      <CustomButton title="Salvar alterações" onPress={handleUpdate} style={{ marginTop: 10 }} />
      <CustomButton title="Excluir registro" variant="danger" onPress={handleDelete} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 20, gap: 12, paddingBottom: 40 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', marginTop: 6 },
  meta: { marginBottom: 4 },
  row: { flexDirection: 'row', gap: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1 },
  label: { fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  energyRow: { flexDirection: 'row', gap: 8 },
  energyBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, gap: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
});