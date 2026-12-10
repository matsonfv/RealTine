import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import {
  buildRealisticDayTemplate,
  buildTimelineWithGaps,
  calculateRealismIndex,
  formatMinutes,
  getFocusedTotals,
  getTodayISO,
} from '../utils/helpers';
import ActivityCard from '../components/ActivityCard';
import EmptyState from '../components/EmptyState';
import DeviationModal from '../components/DeviationModal';
import AnimatedScreen from '../components/AnimatedScreen';
import CleanLoader from '../components/CleanLoader';
import DateSelector from '../components/DateSelector';
import ShutdownRitualModal from '../components/ShutdownRitualModal';
import RealisticTemplateModal from '../components/RealisticTemplateModal';
import SyncErrorNotice from '../components/SyncErrorNotice';

export default function TodayScreen({ navigation }) {
  const {
    blocks,
    selectedBlocks,
    selectedDate,
    setSelectedDate,
    shiftDate,
    scheduleSettings,
    migrateUnfinishedToTomorrow,
    applyRealisticTemplate,
    completeShutdownRitual,
    syncing,
    syncError,
    initialLoading,
    refreshBlocks,
    startTimer,
    stopTimer,
    updateBlock,
  } = useRoutine();
  const { colors, avatar, fs } = useTheme();

  const [checkinBlock, setCheckinBlock] = useState(null);
  const [shutdownOpen, setShutdownOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);

  const totals = getFocusedTotals(selectedBlocks);
  const realism = calculateRealismIndex(selectedBlocks);
  const overplannedMinutes = totals.planned - scheduleSettings.dailyLimitMinutes;

  const gaps = buildTimelineWithGaps(
    selectedBlocks,
    scheduleSettings.dayStartHour,
    scheduleSettings.dayEndHour
  ).filter((i) => i.itemType === 'gap');

  const realisticTemplate = useMemo(
    () => buildRealisticDayTemplate(blocks, scheduleSettings.dailyLimitMinutes),
    [blocks, scheduleSettings.dailyLimitMinutes]
  );

  async function handleStopTimer(blockId) {
    const result = await stopTimer(blockId);
    if (result?.block) {
      setCheckinBlock(result.block);
    }
  }

  async function handleSaveCheckin(blockId, payload) {
    await updateBlock(blockId, payload);
    setCheckinBlock(null);
  }

  async function handleApplyTemplate(items) {
    const count = await applyRealisticTemplate(items, selectedDate);
    Alert.alert('Rotina aplicada!', `${count} atividade(s) realista(s) adicionada(s) ao dia.`);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerLeft} onPress={() => navigation.navigate('Perfil')}>
            {avatar.type === 'photo' ? (
              <Image source={{ uri: avatar.value }} style={[styles.avatarImg, { borderColor: colors.primary }]} />
            ) : (
              <View style={[styles.avatarIconBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name={avatar.value} size={24} color={colors.primary} />
              </View>
            )}
            <View>
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(21) }]}>Seu dia</Text>
              <Text style={[styles.subHeader, { color: colors.textSecondary, fontSize: fs(12) }]}>
                Limite: {formatMinutes(scheduleSettings.dailyLimitMinutes)}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setTemplateOpen(true)}
              accessibilityLabel="Gerar dia realista"
            >
              <Ionicons name="sparkles-outline" size={19} color={colors.planned} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setShutdownOpen(true)}
              accessibilityLabel="Ritual de fechamento"
            >
              <Ionicons name="moon-outline" size={19} color={colors.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={refreshBlocks}
              disabled={syncing}
              accessibilityLabel="Atualizar dados"
            >
              <Ionicons name="refresh-outline" size={20} color={syncing ? colors.primary : colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <DateSelector
          selectedDate={selectedDate}
          onPrev={() => shiftDate(-1)}
          onNext={() => shiftDate(1)}
          onToday={() => setSelectedDate(getTodayISO())}
        />

        <SyncErrorNotice message={syncError} />

        {overplannedMinutes > 0 ? (
          <View
            style={[
              styles.overplanBanner,
              { backgroundColor: `${colors.danger}18`, borderColor: colors.danger },
            ]}
          >
            <Ionicons name="warning-outline" size={18} color={colors.danger} />
            <Text style={[styles.overplanText, { color: colors.textPrimary, fontSize: fs(12) }]}>
              Atenção: seu plano focado passou{' '}
              <Text style={{ color: colors.danger, fontWeight: '800' }}>
                {formatMinutes(overplannedMinutes)}
              </Text>{' '}
              do seu limite realista.
            </Text>
          </View>
        ) : null}

        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.metricsRow}>
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary, fontSize: fs(12) }]}>Previsto</Text>
              <Text style={[styles.metricValue, { color: colors.planned, fontSize: fs(15) }]}>
                {formatMinutes(totals.planned)}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary, fontSize: fs(12) }]}>Feito</Text>
              <Text style={[styles.metricValue, { color: colors.primary, fontSize: fs(15) }]}>
                {formatMinutes(totals.actual)}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary, fontSize: fs(12) }]}>Precisão</Text>
              <Text style={[styles.metricValue, { color: colors.success, fontSize: fs(15) }]}>{realism}%</Text>
            </View>
          </View>

          {totals.parallelActual > 0 ? (
            <Text style={{ color: colors.textSecondary, fontSize: fs(11), textAlign: 'center' }}>
              + {formatMinutes(totals.parallelActual)} em atividades paralelas (sem duplicar carga)
            </Text>
          ) : null}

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

        {initialLoading && selectedBlocks.length === 0 ? (
          <CleanLoader label="Buscando sua rotina..." mode="fullscreen" />
        ) : (
          <FlatList
            data={selectedBlocks}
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
                title="Dia livre por enquanto"
                subtitle="Crie uma atividade no botão Novo ou toque no ícone de brilho no topo para aplicar seu Dia Realista."
                actionLabel="Adicionar atividade"
                onAction={() => navigation.navigate('CreateActivity', { mode: 'planned', date: selectedDate })}
              />
            }
          />
        )}

        <DeviationModal
          key={`${checkinBlock?.id || ''}:${checkinBlock?.energy_level || ''}:${checkinBlock?.mood_tag || ''}:${checkinBlock?.deviation_reason || ''}`}
          visible={!!checkinBlock}
          block={checkinBlock}
          onSaveCheckin={handleSaveCheckin}
          onClose={() => setCheckinBlock(null)}
        />

        <RealisticTemplateModal
          visible={templateOpen}
          targetDate={selectedDate}
          templateItems={realisticTemplate}
          onApply={handleApplyTemplate}
          onClose={() => setTemplateOpen(false)}
        />

        <ShutdownRitualModal
          visible={shutdownOpen}
          dateISO={selectedDate}
          blocks={selectedBlocks}
          gaps={gaps}
          onFillGap={(gap) =>
            navigation.navigate('CreateActivity', {
              mode: 'actual',
              date: selectedDate,
              prefillStart: gap.start,
              prefillMinutes: String(Math.min(gap.durationMinutes, 120)),
            })
          }
          onMigrateUnfinished={() => migrateUnfinishedToTomorrow(selectedDate)}
          onFinishRitual={() => completeShutdownRitual(selectedDate)}
          onClose={() => setShutdownOpen(false)}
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
    paddingBottom: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarImg: { width: 42, height: 42, borderRadius: 21, borderWidth: 2 },
  avatarIconBox: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800' },
  subHeader: { fontWeight: '600', marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  overplanBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 12, padding: 10, borderRadius: 12, borderWidth: 1 },
  overplanText: { flex: 1, lineHeight: 18 },
  summaryCard: { marginHorizontal: 20, marginBottom: 14, padding: 14, borderRadius: 14, borderWidth: 1, gap: 10 },
  metricsRow: { flexDirection: 'row' },
  metricCol: { flex: 1, alignItems: 'center' },
  metricLabel: { marginBottom: 4 },
  metricValue: { fontWeight: '800' },
  divider: { width: 1 },
  progressTrack: { height: 6, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  listContent: { paddingHorizontal: 20, paddingBottom: 140, flexGrow: 1 },
});