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
import { useTheme } from '../contexts/ThemeContext';
import { DEFAULT_CATEGORIES } from '../data/defaultData';
import CustomButton from '../components/CustomButton';

export default function CreateActivityScreen({ navigation, route }) {
  const initialUnplanned = route.params?.mode === 'actual';
  const prefillStart = route.params?.prefillStart || '09:00';
  const prefillMinutes = route.params?.prefillMinutes || (initialUnplanned ? '30' : '45');

  const { addBlock } = useRoutine();
  const { colors } = useTheme();

  const [title, setTitle] = useState('');
  const [selectedCat, setSelectedCat] = useState(DEFAULT_CATEGORIES[0]);
  const [plannedStart, setPlannedStart] = useState(prefillStart);
  const [plannedMinutes, setPlannedMinutes] = useState(prefillMinutes);
  const [actualMinutes, setActualMinutes] = useState(initialUnplanned ? prefillMinutes : '0');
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
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View>
            <Text style={[styles.switchTitle, { color: colors.textPrimary }]}>
              Atividade não planejada (imprevisto)?
            </Text>
            <Text style={[styles.switchSub, { color: colors.textSecondary }]}>
              Conta apenas no tempo real executado
            </Text>
          </View>
          <Switch
            value={isUnplanned}
            onValueChange={setIsUnplanned}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        <Text style={[styles.label, { color: colors.textSecondary }]}>Atividade</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
          placeholder="Ex: Estudar React Native, Academia, Reunião..."
          placeholderTextColor={colors.textSecondary}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>Categoria</Text>
        <View style={styles.catGrid}>
          {DEFAULT_CATEGORIES.map((cat) => {
            const active = selectedCat.name === cat.name;
            return (
              <TouchableOpacity
                key={cat.name}
                onPress={() => setSelectedCat(cat)}
                style={[
                  styles.catChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  active && { borderColor: cat.color, backgroundColor: `${cat.color}25` },
                ]}
              >
                <Text style={[styles.catText, { color: active ? cat.color : colors.textSecondary }]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Horário (HH:MM)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
              value={plannedStart}
              onChangeText={setPlannedStart}
              placeholder="09:00"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {!isUnplanned ? (
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Planejado (min)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                keyboardType="numeric"
                value={plannedMinutes}
                onChangeText={setPlannedMinutes}
              />
            </View>
          ) : null}

          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Real feito (min)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
              keyboardType="numeric"
              value={actualMinutes}
              onChangeText={setActualMinutes}
            />
          </View>
        </View>

        <Text style={[styles.label, { color: colors.textSecondary }]}>Observações (opcional)</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, height: 80, textAlignVertical: 'top' },
          ]}
          multiline
          placeholder="Contexto ou meta desse bloco..."
          placeholderTextColor={colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
        />

        <CustomButton title="Salvar bloco" onPress={handleSave} style={{ marginTop: 12 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 20, gap: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1 },
  switchTitle: { fontSize: 14, fontWeight: '700' },
  switchSub: { fontSize: 12, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  catText: { fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
});