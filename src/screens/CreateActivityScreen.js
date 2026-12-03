import React, { useMemo, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { DEFAULT_CATEGORIES } from '../data/defaultData';
import { formatMinutes, getCalibratedSuggestion } from '../utils/helpers';
import CustomButton from '../components/CustomButton';

export default function CreateActivityScreen({ navigation, route }) {
  const initialUnplanned = route.params?.mode === 'actual';
  const prefillStart = route.params?.prefillStart || '09:00';
  const prefillMinutes = route.params?.prefillMinutes || (initialUnplanned ? '30' : '45');
  const targetDate = route.params?.date;

  const { blocks, addBlock } = useRoutine();
  const { colors, fs } = useTheme();

  const [title, setTitle] = useState('');
  const [selectedCat, setSelectedCat] = useState(DEFAULT_CATEGORIES[0]);
  const [plannedStart, setPlannedStart] = useState(prefillStart);
  const [plannedMinutes, setPlannedMinutes] = useState(prefillMinutes);
  const [actualMinutes, setActualMinutes] = useState(initialUnplanned ? prefillMinutes : '0');
  const [isUnplanned, setIsUnplanned] = useState(initialUnplanned);
  const [isParallel, setIsParallel] = useState(false);
  const [notes, setNotes] = useState('');

  // Calibragem automatica baseada nos registros reais anteriores
  const suggestion = useMemo(
    () => getCalibratedSuggestion(blocks, title, selectedCat.name),
    [blocks, title, selectedCat.name]
  );

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Faltou o nome', 'Dê um título curto para a atividade.');
      return;
    }

    await addBlock({
      title,
      category: selectedCat.name,
      categoryColor: selectedCat.color,
      date: targetDate,
      plannedStart,
      plannedMinutes: Number(plannedMinutes) || 0,
      actualMinutes: Number(actualMinutes) || 0,
      isUnplanned,
      executionMode: isParallel ? 'parallel' : 'focused',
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
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.switchTitle, { color: colors.textPrimary, fontSize: fs(14) }]}>
              Foi um imprevisto?
            </Text>
            <Text style={[styles.switchSub, { color: colors.textSecondary, fontSize: fs(12) }]}>
              Conta apenas no tempo feito (não estava no plano)
            </Text>
          </View>
          <Switch
            value={isUnplanned}
            onValueChange={setIsUnplanned}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        {/* Tarefa Focada vs. Paralela */}
        <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.switchTitle, { color: colors.textPrimary, fontSize: fs(14) }]}>
              Atividade paralela?
            </Text>
            <Text style={[styles.switchSub, { color: colors.textSecondary, fontSize: fs(12) }]}>
              Ex: ouvir podcast enquanto arruma a casa (não duplica horas do dia)
            </Text>
          </View>
          <Switch
            value={isParallel}
            onValueChange={setIsParallel}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Atividade</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(15) },
          ]}
          placeholder="Ex: Estudar React Native, Treino, Reunião..."
          placeholderTextColor={colors.textSecondary}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Categoria</Text>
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
                <Text style={{ color: active ? cat.color : colors.textSecondary, fontSize: fs(13), fontWeight: '600' }}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Banner de Calibragem Automatica de Estimativas */}
        {!isUnplanned && suggestion ? (
          <View
            style={[
              styles.calibrationBox,
              { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}66` },
            ]}
          >
            <Ionicons name="analytics-outline" size={18} color={colors.primary} />
            <Text style={{ flex: 1, color: colors.textPrimary, fontSize: fs(12), lineHeight: 18 }}>
              Nos últimos {suggestion.sampleCount} registros de {suggestion.basis}, você levou em média{' '}
              <Text style={{ fontWeight: '800', color: colors.primary }}>
                {formatMinutes(suggestion.rawAverage)}
              </Text>
              .
            </Text>
            <TouchableOpacity
              onPress={() => setPlannedMinutes(String(suggestion.suggestedMinutes))}
              style={[styles.applyChip, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: fs(11) }}>
                Usar {suggestion.suggestedMinutes}m
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>Início</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
              ]}
              value={plannedStart}
              onChangeText={setPlannedStart}
              placeholder="09:00"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {!isUnplanned ? (
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>Previsto (min)</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
                ]}
                keyboardType="numeric"
                value={plannedMinutes}
                onChangeText={setPlannedMinutes}
              />
            </View>
          ) : null}

          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(12) }]}>Feito (min)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
              ]}
              keyboardType="numeric"
              value={actualMinutes}
              onChangeText={setActualMinutes}
            />
          </View>
        </View>

        <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Anotações (opcional)</Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
              fontSize: fs(14),
              height: 80,
              textAlignVertical: 'top',
            },
          ]}
          multiline
          placeholder="Algum detalhe importante..."
          placeholderTextColor={colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
        />

        <CustomButton title="Salvar atividade" onPress={handleSave} style={{ marginTop: 10 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 20, gap: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1 },
  switchTitle: { fontWeight: '700' },
  switchSub: { marginTop: 2 },
  label: { fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  calibrationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  applyChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  row: { flexDirection: 'row', gap: 10 },
});