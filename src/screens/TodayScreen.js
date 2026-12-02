import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { calculateRealismIndex, formatMinutes, getTodayISO } from '../utils/helpers';
import ActivityCard from '../components/ActivityCard';
import EmptyState from '../components/EmptyState';
import DeviationModal from '../components/DeviationModal';
import AnimatedScreen from '../components/AnimatedScreen';

export default function TodayScreen({ navigation }) {
  const { todayBlocks, syncing, refreshBlocks, startTimer, stopTimer, updateBlock } = useRoutine();
  const { colors, avatar } = useTheme();
  const [deviationBlock, setDeviationBlock] = useState(null);

  const totalPlanned = todayBlocks.reduce((acc, b) => acc + (Number(b.planned_minutes) || 0), 0);
  const totalActual = todayBlocks.reduce((acc, b) => acc + (Number(b.actual_minutes) || 0), 0);
  const realism = calculateRealismIndex(todayBlocks);

  async function handleStopTimer(blockId) {
    const result = await stopTimer(blockId);
    // Se fugiu mais de 15% do previsto, abre o modal de 1 toque para marcar o motivo
    if (result?.divergence?.needsReason && !result.block.deviation_reason) {
      setDeviationBlock(result.block);
    }
  }

  async function handleSelectDeviation(blockId, reason) {
    await updateBlock(blockId, { deviation_reason: reason });
    setDeviationBlock(null);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerLeft}
            onPress={() => navigation.navigate('Perfil')}
          >
            {avatar.type === 'photo' ? (
              <Image source={{ uri: avatar.value }} style={[styles.avatarImg, { borderColor: colors.primary }]} />
            ) : (
              <View style={[styles.avatarIconBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name={avatar.value} size={24} color={colors.primary} />
              </View>
            )}
            <View>
              <Text style={[styles.dateLabel, { color: colors.textSecondary }]}>
                Hoje • {getTodayISO()}
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Minha Rotina</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            {/* Botao manual para atualizar dados do app */}
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={refreshBlocks}
              disabled={syncing}
              accessibilityLabel="Atualizar rotina"
            >
              {syncing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="refresh-outline" size={20} color={colors.textPrimary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('CreateActivity', { mode: 'planned' })}
            >
              <Ionicons name="add" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Card de Resumo + Barra de Indice de Realismo */}
        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.metricsRow}>
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Planejado</Text>
              <Text style={[styles.metricValue, { color: colors.planned }]}>
                {formatMinutes(totalPlanned)}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Realizado</Text>
              <Text style={[styles.metricValue, { color: colors.primary }]}>
                {formatMinutes(totalActual)}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Realismo</Text>
              <Text style={[styles.metricValue, { color: colors.success }]}>{realism}%</Text>
            </View>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: colors.background }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${realism}%`,
                  backgroundColor: realism >= 75 ? colors.success : realism >= 50 ? colors.warning : colors.danger,
                },
              ]}
            />
          </View>
        </View>

        <FlatList
          data={todayBlocks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={syncing} onRefresh={refreshBlocks} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <ActivityCard
              item={item}
              onPress={() => navigation.navigate('ActivityDetail', { blockId: item.id })}
              onStartTimer={startTimer}
              onStopTimer={handleStopTimer}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="today-outline"
              title="Nenhum bloco planejado hoje"
              subtitle="Crie sua primeira atividade acima ou peça à Tine no botão flutuante para montar seus blocos."
              actionLabel="Criar primeiro bloco"
              onAction={() => navigation.navigate('CreateActivity', { mode: 'planned' })}
            />
          }
        />

        <DeviationModal
          visible={!!deviationBlock}
          block={deviationBlock}
          onSelectReason={handleSelectDeviation}
          onClose={() => setDeviationBlock(null)}
        />
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarImg: { width: 42, height: 42, borderRadius: 21, borderWidth: 2 },
  avatarIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateLabel: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '800' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  metricsRow: { flexDirection: 'row' },
  metricCol: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 12, marginBottom: 4 },
  metricValue: { fontSize: 16, fontWeight: '800' },
  divider: { width: 1 },
  progressTrack: { height: 6, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  listContent: { paddingHorizontal: 20, paddingBottom: 140, flexGrow: 1 },
});