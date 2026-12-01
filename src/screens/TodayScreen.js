import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoutine } from '../contexts/RoutineContext';
import { COLORS } from '../theme/colors';
import { calculateRealismIndex, formatMinutes, getTodayISO } from '../utils/helpers';
import ActivityCard from '../components/ActivityCard';
import EmptyState from '../components/EmptyState';

export default function TodayScreen({ navigation }) {
  const { todayBlocks, startTimer, stopTimer } = useRoutine();

  const totalPlanned = todayBlocks.reduce((acc, b) => acc + (Number(b.planned_minutes) || 0), 0);
  const totalActual = todayBlocks.reduce((acc, b) => acc + (Number(b.actual_minutes) || 0), 0);
  const realism = calculateRealismIndex(todayBlocks);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.dateLabel}>Hoje • {getTodayISO()}</Text>
          <Text style={styles.title}>Minha Rotina</Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('CreateActivity', { mode: 'planned' })}
        >
          <Ionicons name="add" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Card de resumo instantaneo */}
      <View style={styles.summaryCard}>
        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>Planejado</Text>
          <Text style={[styles.metricValue, { color: COLORS.planned }]}>
            {formatMinutes(totalPlanned)}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>Realizado</Text>
          <Text style={[styles.metricValue, { color: COLORS.primary }]}>
            {formatMinutes(totalActual)}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>Realismo</Text>
          <Text style={[styles.metricValue, { color: COLORS.success }]}>{realism}%</Text>
        </View>
      </View>

      {/* Listagem dinamica com FlatList e tratamento visual de lista vazia */}
      <FlatList
        data={todayBlocks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <ActivityCard
            item={item}
            onPress={() => navigation.navigate('ActivityDetail', { blockId: item.id })}
            onStartTimer={startTimer}
            onStopTimer={stopTimer}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="today-outline"
            title="Nenhum bloco planejado hoje"
            subtitle="Comece definindo sua primeira atividade planejada ou registre algo que já fez para comparar com sua meta."
            actionLabel="Criar primeiro bloco"
            onAction={() => navigation.navigate('CreateActivity', { mode: 'planned' })}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  dateLabel: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800' },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricCol: { flex: 1, alignItems: 'center' },
  metricLabel: { color: COLORS.textSecondary, fontSize: 12, marginBottom: 4 },
  metricValue: { fontSize: 16, fontWeight: '800' },
  divider: { width: 1, backgroundColor: COLORS.border },
  listContent: { paddingHorizontal: 20, paddingBottom: 140, flexGrow: 1 },
});