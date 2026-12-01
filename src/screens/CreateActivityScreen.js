import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoutine } from '../contexts/RoutineContext';
import { DEFAULT_CATEGORIES } from '../data/defaultData';
import { COLORS } from '../theme/colors';
import CustomButton from '../components/CustomButton';

export default function CreateActivityScreen({ navigation, route }) {
  const initialUnplanned = route.params?.mode === 'actual';
  const { addBlock } = useRoutine();

  const [title, setTitle] = useState('');
  const [selectedCat, setSelectedCat] = useState(DEFAULT_CATEGORIES[0]);
  const [plannedStart, setPlannedStart] = useState('09:00');
  const [plannedMinutes, setPlannedMinutes] = useState('45');
  const [actualMinutes, setActualMinutes] = useState(initialUnplanned ? '30' : '0');
  const [isUnplanned, setIsUnplanned] = useState(initialUnplanned);
  const [notes, setNotes] = useState('');

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Título obrigatório', 'Dê um nome para a atividade.');
      return;
    }

    await addBlock({
      title,
      category: selectedCat.name,
      categoryColor: selectedCat.color,
      plannedStart,
      plannedMinutes: Number(plannedMinutes) || 0,
      actualMinutes: Number(actualMinutes) || 0,
      isUnplanned,
      notes,
    });

    navigation.goBack();
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.root}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchTitle}>Atividade não planejada (imprevisto)?</Text>
            <Text style={styles.switchSub}>Conta apenas no tempo real executado</Text>
          </View>
          <Switch
            value={isUnplanned}
            onValueChange={setIsUnplanned}
            trackColor={{ false: COLORS.border, true: COLORS.primary }}
          />
        </View>

        <Text style={styles.label}>Atividade</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Estudar React Native, Academia, Reunião..."
          placeholderTextColor={COLORS.textSecondary}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={styles.label}>Categoria</Text>
        <View style={styles.catGrid}>
          {DEFAULT_CATEGORIES.map((cat) => {
            const active = selectedCat.name === cat.name;
            return (
              <TouchableOpacity
                key={cat.name}
                onPress={() => setSelectedCat(cat)}
                style={[
                  styles.catChip,
                  active && { borderColor: cat.color, backgroundColor: `${cat.color}25` },
                ]}
              >
                <Text style={[styles.catText, active && { color: cat.color }]}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Horário (HH:MM)</Text>
            <TextInput
              style={styles.input}
              value={plannedStart}
              onChangeText={setPlannedStart}
              placeholder="09:00"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>

          {!isUnplanned ? (
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Planejado (min)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={plannedMinutes}
                onChangeText={setPlannedMinutes}
              />
            </View>
          ) : null}

          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Real já feito (min)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={actualMinutes}
              onChangeText={setActualMinutes}
            />
          </View>
        </View>

        <Text style={styles.label}>Observações (opcional)</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          multiline
          placeholder="Contexto ou meta desse bloco..."
          placeholderTextColor={COLORS.textSecondary}
          value={notes}
          onChangeText={setNotes}
        />

        <CustomButton title="Salvar bloco" onPress={handleSave} style={{ marginTop: 12 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: 20, gap: 12 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  switchTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  switchSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 4 },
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
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
});