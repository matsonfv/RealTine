import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  calculateRealismIndex,
  diffDaysISO,
  filterBlocksByLastDays,
  formatMinutes,
  getCategoryAnalytics,
  getPeriodHeatmap,
  getTodayISO,
} from '../utils/helpers';
import AnimatedScreen from '../components/AnimatedScreen';
import CleanLoader from '../components/CleanLoader';
import { Alert } from 'react-native'; // adicione Alert aos imports do react-native
import { useAuth } from '../contexts/AuthContext';
import { getEnergyByCategory } from '../utils/helpers'; // adicione aos imports de helpers
import { exportReportCSV, exportReportPDF } from '../services/exportService';
import CustomButton from '../components/CustomButton';

export default function InsightsScreen() {
  const {
    blocks,
    activeCycle,
    startAuditCycle,
    finishAuditCycle,
    syncing,
    initialLoading,
    refreshBlocks,
  } = useRoutine();
  const { colors, fs } = useTheme();
  const [periodDays, setPeriodDays] = useState(7);

  const periodBlocks = filterBlocksByLastDays(blocks, periodDays);
  const realism = calculateRealismIndex(periodBlocks);
  const categoryStats = getCategoryAnalytics(periodBlocks);
  const heatmap = getPeriodHeatmap(periodBlocks);
  const { user } = useAuth();
  const [exporting, setExporting] = useState(false);
  const energyStats = getEnergyByCategory(periodBlocks);

  async function handleExport(type) {
    if (!periodBlocks.length) {
      Alert.alert('Sem dados', `Não há registros nos últimos ${periodDays} dias para exportar.`);
      return;
    }
    setExporting(true);
    try {
      if (type === 'pdf') {
        await exportReportPDF(periodBlocks, periodDays, user?.user_metadata?.display_name);
      } else {
        await exportReportCSV(periodBlocks, periodDays);
      }
    } catch (err) {
      Alert.alert('Erro na exportação', err.message);
    } finally {
      setExporting(false);
    }
  }

  // Ranking dos motivos de desvio
  const reasonCounts = periodBlocks.reduce((acc, item) => {
    if (item.deviation_reason) {
      acc[item.deviation_reason] = (acc[item.deviation_reason] || 0) + 1;
    }
    return acc;
  }, {});
  const rankedReasons = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]);
  const maxReasonCount = rankedReasons[0]?.[1] || 1;
  const maxCatMins = Math.max(
    ...categoryStats.map((c) => Math.max(c.planned, c.actual)),
    1
  );

  // Progresso do Ciclo de Auditoria ativo
  const cycleDay = activeCycle
    ? Math.min(
        activeCycle.duration_days,
        Math.max(1, diffDaysISO(activeCycle.start_date, getTodayISO()) + 1)
      )
    : 0;
  const cyclePercent = activeCycle ? Math.round((cycleDay / activeCycle.duration_days) * 100) : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        {initialLoading && blocks.length === 0 ? (
          <CleanLoader label="Calculando seu resumo..." mode="fullscreen" />
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl refreshing={syncing} onRefresh={refreshBlocks} tintColor={colors.primary} />
            }
          >
            <View style={styles.topHeader}>
              <View>
                <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(25) }]}>Resumo</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fs(12) }]}>
                  Diagnóstico real dos últimos {periodDays} dias
                </Text>
              </View>

              <View style={[styles.filterPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {[7, 30].map((d) => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setPeriodDays(d)}
                    style={[
                      styles.filterBtn,
                      periodDays === d && { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        { color: periodDays === d ? '#FFF' : colors.textSecondary, fontSize: fs(12) },
                      ]}
                    >
                      {d}d
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Card: Ciclo de Auditoria (3, 7 ou 14 dias) */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardRow}>
                <Ionicons name="flag-outline" size={18} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
                  Ciclo de Auditoria
                </Text>
              </View>

              {activeCycle ? (
                <View style={{ gap: 10 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                    Dia <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{cycleDay}</Text> de{' '}
                    {activeCycle.duration_days} • Realismo no período:{' '}
                    <Text style={{ color: colors.success, fontWeight: '800' }}>{realism}%</Text>
                  </Text>
                  <View style={[styles.track, { backgroundColor: colors.background }]}>
                    <View style={[styles.fill, { width: `${cyclePercent}%`, backgroundColor: colors.primary }]} />
                  </View>
                  <TouchableOpacity onPress={finishAuditCycle}>
                    <Text style={{ color: colors.textSecondary, fontSize: fs(12), fontWeight: '600' }}>
                      Encerrar ciclo atual
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                    Escolha um período pra auditar sua rotina real sem pular dias:
                  </Text>
                  <View style={styles.cycleBtns}>
                    {[3, 7, 14].map((days) => (
                      <TouchableOpacity
                        key={days}
                        onPress={() => startAuditCycle(days)}
                        style={[styles.cycleChip, { backgroundColor: colors.background, borderColor: colors.primary }]}
                      >
                        <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(13) }}>
                          {days} dias
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>

            {/* Grafico de Barras Agrupadas: Previsto vs Feito por Categoria */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
                Previsto vs. Feito por categoria
              </Text>
              {categoryStats.length === 0 ? (
                <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                  Ainda não há dados nesses últimos {periodDays} dias.
                </Text>
              ) : (
                categoryStats.map((cat) => (
                  <View key={cat.name} style={styles.catRow}>
                    <View style={styles.catHeader}>
                      <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(13) }}>
                        {cat.name}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: fs(11) }}>
                        {formatMinutes(cat.planned)} / {formatMinutes(cat.actual)}
                        {cat.factor ? ` (${cat.factor}x)` : ''}
                      </Text>
                    </View>
                    <View style={styles.dualBars}>
                      <View style={[styles.barBg, { backgroundColor: colors.background }]}>
                        <View
                          style={[
                            styles.barValue,
                            { width: `${Math.round((cat.planned / maxCatMins) * 100)}%`, backgroundColor: colors.planned },
                          ]}
                        />
                      </View>
                      <View style={[styles.barBg, { backgroundColor: colors.background }]}>
                        <View
                          style={[
                            styles.barValue,
                            { width: `${Math.round((cat.actual / maxCatMins) * 100)}%`, backgroundColor: colors.primary },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Mapa de Calor de Turnos Criticos */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
                Horários em que a rotina mais desanda
              </Text>
              <View style={styles.heatRow}>
                {heatmap.map((p) => {
                  const heatColor =
                    p.rate >= 60 ? colors.danger : p.rate >= 30 ? colors.warning : colors.success;
                  return (
                    <View
                      key={p.key}
                      style={[
                        styles.heatCell,
                        { backgroundColor: `${heatColor}18`, borderColor: heatColor },
                      ]}
                    >
                      <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: fs(13) }}>
                        {p.label}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: fs(10) }}>{p.range}</Text>
                      <Text style={{ color: heatColor, fontWeight: '900', fontSize: fs(18), marginTop: 4 }}>
                        {p.rate}%
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: fs(10) }}>desvios</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Ranking Visual dos Ladroes de Tempo */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
                Maiores ladrões de tempo
              </Text>
              {rankedReasons.length === 0 ? (
                <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                  Nenhum desvio anotado nesse período.
                </Text>
              ) : (
                rankedReasons.map(([reason, count]) => (
                  <View key={reason} style={{ marginBottom: 10 }}>
                    <View style={styles.catHeader}>
                      <Text style={{ color: colors.textPrimary, fontSize: fs(13) }}>{reason}</Text>
                      <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(13) }}>
                        {count}x
                      </Text>
                    </View>
                    <View style={[styles.barBg, { backgroundColor: colors.background, marginTop: 4 }]}>
                      <View
                        style={[
                          styles.barValue,
                          { width: `${Math.round((count / maxReasonCount) * 100)}%`, backgroundColor: colors.primary },
                        ]}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
            {/* Card: Energia x Categoria */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
                Energia × Categoria
              </Text>
              {energyStats.length === 0 ? (
                <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                  Marque seu nível de energia no check-in após encerrar atividades para descobrir o que te drena ou recarrega.
                </Text>
              ) : (
                energyStats.map((item) => {
                  const impactColor =
                    item.avg >= 2.4 ? colors.success : item.avg >= 1.7 ? colors.warning : colors.danger;
                  return (
                    <View
                      key={item.name}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                      }}
                    >
                      <View>
                        <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(13) }}>
                          {item.name}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: fs(11) }}>
                          Média {item.avg} / 3.0 ({item.count} check-ins)
                        </Text>
                      </View>
                      <Text style={{ color: impactColor, fontWeight: '800', fontSize: fs(12) }}>
                        {item.impact}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>

            {/* Card: Exportacao PDF e CSV */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 6 }]}>
                Exportar auditoria ({periodDays} dias)
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 12 }}>
                Gere um relatório visual em PDF ou baixe sua planilha CSV para backup.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <CustomButton
                  title="Exportar PDF"
                  onPress={() => handleExport('pdf')}
                  loading={exporting}
                  style={{ flex: 1 }}
                />
                <CustomButton
                  title="Exportar CSV"
                  variant="outline"
                  onPress={() => handleExport('csv')}
                  disabled={exporting}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </ScrollView>
        )}
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 140, gap: 14 },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '800' },
  subtitle: { marginTop: 2 },
  filterPill: { flexDirection: 'row', borderRadius: 10, borderWidth: 1, padding: 3 },
  filterBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  filterText: { fontWeight: '700' },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  sectionTitle: { fontWeight: '800' },
  track: { height: 8, borderRadius: 99, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
  cycleBtns: { flexDirection: 'row', gap: 8 },
  cycleChip: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  catRow: { marginBottom: 12 },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  dualBars: { gap: 4 },
  barBg: { height: 7, borderRadius: 99, overflow: 'hidden' },
  barValue: { height: '100%', borderRadius: 99 },
  heatRow: { flexDirection: 'row', gap: 8 },
  heatCell: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 10, alignItems: 'center' },
});