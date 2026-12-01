import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoutine } from '../contexts/RoutineContext';
import { COLORS } from '../theme/colors';
import { formatMinutes } from '../utils/helpers';
import EmptyState from '../components/EmptyState';

// Aba "Espelho": compara lado a lado o tempo planejado e o tempo real de cada atividade
export default function CompareScreen({ navigation }) {
  const { todayBlocks } = useRoutine();

  function renderMirrorRow({ item }) {
    const planned = Number(item.planned_minutes) || 0;
    const actual = Number(item.actual_minutes) || 0;
    const diff = actual - planned;
    const diffLabel =
      diff === 0 ? 'Na meta' : diff > 0 ? `+${diff}m estouro` : `${diff}m economia`;
    const diffColor =
      item.status === 'unplanned'
        ? COLORS.warning
        : diff > 0
        ? COLORS.danger
        : COLORS.success;

    return (
      <TouchableOpacity
        style={styles.rowCard}
        onPress={() => navigation.navigate('ActivityDetail', { blockId: item.id })}
      >
        <View style={styles.colLeft}>
          <Text style={styles.colTag}>PLANEJADO • {item.planned_start}</Text>
          <Text style={styles.blockTitle} numberOfLines={1}>
            {item.planned_minutes > 0 ? item.title : 'Não previsto'}
          </Text>
          <Text style={styles.plannedValue}>{formatMinutes(planned)}</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.colRight}>
          <Text style={[styles.colTag, { color: COLORS.primary }]}>REALIZADO</Text>
          <Text style={styles.blockTitle} numberOfLines={1}>
            {actual > 0 ? item.title : 'Aguardando execução'}
          </Text>
          <View style={styles.diffRow}>
            <Text style={styles.actualValue}>{formatMinutes(actual)}</Text>
            <Text style={[styles.diffBadge, { color: diffColor }]}>{diffLabel}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Espelho do Dia</Text>
        <Text style={styles.subtitle}>Planejado à esquerda vs. Realidade à direita</Text>
      </View>

      <FlatList
        data={todayBlocks}
        keyExtractor={(item) => item.id}
        renderItem={renderMirrorRow}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="git-compare-outline"
            title="Nada para comparar ainda"
            subtitle="Adicione atividades na aba Hoje ou lance uma atividade não planejada para visualizar seu espelho."
            actionLabel="Registrar atividade"
            onAction={() => navigation.navigate('CreateActivity', { mode: 'actual' })}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  list: { paddingHorizontal: 20, paddingBottom: 140, flexGrow: 1 },
  rowCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  colLeft: { flex: 1, paddingRight: 10 },
  colRight: { flex: 1, paddingLeft: 10 },
  verticalDivider: { width: 1, backgroundColor: COLORS.border },
  colTag: { color: COLORS.planned, fontSize: 10, fontWeight: '800', marginBottom: 4 },
  blockTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700', marginBottom: 6 },
  plannedValue: { color: COLORS.planned, fontSize: 14, fontWeight: '700' },
  diffRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actualValue: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  diffBadge: { fontSize: 11, fontWeight: '700' },
});