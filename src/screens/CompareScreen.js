import React from 'react';
import {
  FlatList,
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
import {
  buildTimelineWithGaps,
  formatMinutes,
  getBlockDivergence,
  getTodayISO,
} from '../utils/helpers';
import EmptyState from '../components/EmptyState';
import GapCard from '../components/GapCard';
import AnimatedScreen from '../components/AnimatedScreen';
import CleanLoader from '../components/CleanLoader';
import DateSelector from '../components/DateSelector';
import SyncErrorNotice from '../components/SyncErrorNotice';

export default function CompareScreen({ navigation }) {
  // 1. Troca todayBlocks pelos dados da data selecionada + configuracao de janela horaria
  const {
    selectedBlocks,
    selectedDate,
    setSelectedDate,
    shiftDate,
    scheduleSettings,
    syncing,
    syncError,
    initialLoading,
    refreshBlocks,
  } = useRoutine();
  const { colors, fs } = useTheme();

  // 2. Usa os horarios configurados no perfil em vez de '07:00' e '23:00' fixos
  const timelineItems = buildTimelineWithGaps(
    selectedBlocks,
    scheduleSettings.dayStartHour,
    scheduleSettings.dayEndHour
  );

  const totalGapsMinutes = timelineItems
    .filter((i) => i.itemType === 'gap')
    .reduce((acc, g) => acc + g.durationMinutes, 0);

  function renderTimelineItem({ item }) {
    if (item.itemType === 'gap') {
      return (
        <GapCard
          gap={item}
          onFillGap={(gap) =>
            navigation.navigate('CreateActivity', {
              mode: 'actual',
              date: selectedDate, // 3. Garante que a lacuna preenchida salve na data selecionada
              prefillStart: gap.start,
              prefillMinutes: String(Math.min(gap.durationMinutes, 120)),
            })
          }
        />
      );
    }

    const { block, plannedEnd, actualEnd } = item;
    const divergence = getBlockDivergence(block);
    const maxMins = Math.max(Number(block.planned_minutes) || 0, Number(block.actual_minutes) || 0, 1);
    const plannedWidth = `${Math.round(((Number(block.planned_minutes) || 0) / maxMins) * 100)}%`;
    const actualWidth = `${Math.round(((Number(block.actual_minutes) || 0) / maxMins) * 100)}%`;

    const badgeColor =
      divergence.type === 'unplanned'
        ? colors.warning
        : divergence.type === 'overrun'
        ? colors.danger
        : divergence.type === 'pending'
        ? colors.textSecondary
        : colors.success;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => navigation.navigate('ActivityDetail', { blockId: block.id })}
      >
        <View
          style={[
            styles.colLeft,
            {
              backgroundColor: `${colors.planned}12`,
              borderColor: `${colors.planned}55`,
            },
          ]}
        >
          <Text style={[styles.colTag, { color: colors.planned, fontSize: fs(10) }]}>
            PREVISTO • {block.planned_start}–{plannedEnd}
          </Text>
          <Text style={[styles.blockTitle, { color: colors.textPrimary, fontSize: fs(14) }]} numberOfLines={1}>
            {block.planned_minutes > 0 ? block.title : 'Não estava no plano'}
          </Text>
          <View style={[styles.barTrack, { backgroundColor: colors.background }]}>
            <View style={[styles.barFill, { width: plannedWidth, backgroundColor: colors.planned }]} />
          </View>
          <Text style={[styles.valueText, { color: colors.planned, fontSize: fs(13) }]}>
            {formatMinutes(block.planned_minutes)}
          </Text>
        </View>

        <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />

        <View
          style={[
            styles.colRight,
            {
              backgroundColor: `${colors.primary}12`,
              borderColor: `${colors.primary}55`,
            },
          ]}
        >
          <Text style={[styles.colTag, { color: colors.primary, fontSize: fs(10) }]}>
            FEITO • {block.actual_minutes > 0 ? `${block.planned_start}–${actualEnd}` : '--:--'}
          </Text>
          <Text style={[styles.blockTitle, { color: colors.textPrimary, fontSize: fs(14) }]} numberOfLines={1}>
            {block.actual_minutes > 0 ? block.title : 'Ainda não feito'}
          </Text>
          <View style={[styles.barTrack, { backgroundColor: colors.background }]}>
            <View style={[styles.barFill, { width: actualWidth, backgroundColor: badgeColor }]} />
          </View>
          <View style={styles.diffRow}>
            <Text style={[styles.valueText, { color: colors.textPrimary, fontSize: fs(13) }]}>
              {formatMinutes(block.actual_minutes)}
            </Text>
            <Text style={[styles.diffBadge, { color: badgeColor, fontSize: fs(11) }]}>
              {divergence.label}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(24) }]}>Espelho</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fs(12) }]}>
              Previsto x Feito • Tempo solto: {formatMinutes(totalGapsMinutes)}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.refreshBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={refreshBlocks}
            disabled={syncing}
          >
            <Ionicons name="refresh-outline" size={20} color={syncing ? colors.primary : colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 4. Seletor de data sincronizado com a aba Hoje */}
        <DateSelector
          selectedDate={selectedDate}
          onPrev={() => shiftDate(-1)}
          onNext={() => shiftDate(1)}
          onToday={() => setSelectedDate(getTodayISO())}
        />

        <SyncErrorNotice message={syncError} />

        {initialLoading && selectedBlocks.length === 0 ? (
          <CleanLoader label="Montando seu espelho..." mode="fullscreen" />
        ) : (
          <FlatList
            data={timelineItems}
            keyExtractor={(item) => item.id}
            renderItem={renderTimelineItem}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl refreshing={syncing} onRefresh={refreshBlocks} tintColor={colors.primary} />
            }
            ListEmptyComponent={
              <EmptyState
                icon="git-compare-outline"
                title="Nada pra comparar nesse dia"
                subtitle="Adicione o que planejou ou já fez pra ver o comparativo lado a lado."
                actionLabel="Anotar atividade"
                onAction={() =>
                  navigation.navigate('CreateActivity', { mode: 'actual', date: selectedDate })
                }
              />
            }
          />
        )}
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: { fontWeight: '800' },
  subtitle: { marginTop: 4 },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 20, paddingBottom: 140, flexGrow: 1 },
  rowCard: { flexDirection: 'row', borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1 },
  colLeft: { flex: 1, padding: 10, borderRadius: 10, borderWidth: 1 },
  colRight: { flex: 1, padding: 10, borderRadius: 10, borderWidth: 1 },
  verticalDivider: { width: 1 },
  colTag: { fontWeight: '800', marginBottom: 4 },
  blockTitle: { fontWeight: '700', marginBottom: 8 },
  barTrack: { height: 6, borderRadius: 99, overflow: 'hidden', marginBottom: 8 },
  barFill: { height: '100%', borderRadius: 99 },
  valueText: { fontWeight: '700' },
  diffRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  diffBadge: { fontWeight: '700' },
});