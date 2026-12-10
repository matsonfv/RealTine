import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import {
  calculateRealismIndex,
  filterBlocksByLastDays,
  formatMinutes,
  getCategoryAnalytics,
  getEnergyByCategory,
  getPeriodHeatmap,
} from '../utils/helpers';
import { evaluateGamification } from '../utils/gamification';
import { exportReportCSV, exportReportPDF } from '../services/exportService';
import AnimatedScreen from '../components/AnimatedScreen';
import PrecisionBadgesCard from '../components/PrecisionBadgesCard';
import CustomButton from '../components/CustomButton';

const PERIOD_OPTIONS = [
  { label: '3 dias', days: 3 },
  { label: '7 dias', days: 7 },
  { label: '14 dias', days: 14 },
];

export default function InsightsScreen() {
  const { blocks, shutdownDates } = useRoutine();
  const { colors, fs } = useTheme();
  const { user } = useAuth();
  const [periodDays, setPeriodDays] = useState(7);
  const [exporting, setExporting] = useState(false);

  const periodBlocks = useMemo(() => filterBlocksByLastDays(blocks, periodDays), [blocks, periodDays]);
  const realism = useMemo(() => calculateRealismIndex(periodBlocks), [periodBlocks]);
  const categories = useMemo(() => getCategoryAnalytics(periodBlocks), [periodBlocks]);
  const heatmap = useMemo(() => getPeriodHeatmap(periodBlocks), [periodBlocks]);
  const energyStats = useMemo(() => getEnergyByCategory(periodBlocks), [periodBlocks]);
  const gamification = useMemo(() => evaluateGamification(blocks, shutdownDates), [blocks, shutdownDates]);

  const reasonStats = useMemo(() => {
    const map = {};
    periodBlocks.forEach((b) => {
      if (b.deviation_reason) {
        map[b.deviation_reason] = (map[b.deviation_reason] || 0) + 1;
      }
    });
    return Object.entries(map)
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);
  }, [periodBlocks]);

  const maxHeatmapActual = Math.max(1, ...heatmap.map((h) => h.actual));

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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(24) }]}>Resumo</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fs(13) }]}>
            Auditoria entre o que você planejou e o que aconteceu de verdade.
          </Text>

          <View style={[styles.periodRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {PERIOD_OPTIONS.map((opt) => {
              const active = periodDays === opt.days;
              return (
                <TouchableOpacity
                  key={opt.days}
                  onPress={() => setPeriodDays(opt.days)}
                  style={[styles.periodBtn, active && { backgroundColor: colors.primary }]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: '700',
                      fontSize: fs(12),
                    }}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.heroLabel, { color: colors.textSecondary, fontSize: fs(12) }]}>
              Índice de Realismo ({periodDays} dias)
            </Text>
            <Text style={[styles.heroScore, { color: colors.primary, fontSize: fs(42) }]}>{realism}%</Text>
            <Text style={[styles.heroCaption, { color: colors.textSecondary, fontSize: fs(13) }]}>
              {realism >= 80
                ? 'Excelente calibração: suas estimativas estão bem próximas da vida real.'
                : realism >= 55
                ? 'Bom progresso: veja abaixo onde o tempo costuma estourar.'
                : 'Seus planos estão otimistas demais. Use o histórico para ajustar.'}
            </Text>
          </View>

          <PrecisionBadgesCard stats={gamification} />

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 12 }]}>
              Previsto vs. Realizado por categoria
            </Text>
            {categories.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                Sem dados suficientes neste ciclo ainda.
              </Text>
            ) : (
              categories.map((cat) => {
                const maxVal = Math.max(cat.planned, cat.actual, 1);
                return (
                  <View key={cat.name} style={styles.catItem}>
                    <View style={styles.catHeader}>
                      <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(14) }}>
                        {cat.name}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: fs(12) }}>
                        {formatMinutes(cat.actual)} / {formatMinutes(cat.planned)}
                        {cat.factor ? ` (${cat.factor}x)` : ''}
                      </Text>
                    </View>
                    <View style={[styles.barBg, { backgroundColor: colors.background }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.min(100, (cat.actual / maxVal) * 100)}%`,
                            backgroundColor: cat.color,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
              Mapa de calor por turno ({periodDays} dias)
            </Text>
            {heatmap.map((slot) => {
              const ratio = Math.min(1, slot.actual / maxHeatmapActual);
              return (
                <View key={slot.key} style={styles.heatRow}>
                  <View style={{ width: 92 }}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(12) }}>
                      {slot.label}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: fs(10) }}>{slot.range}</Text>
                  </View>
                  <View style={[styles.heatTrack, { backgroundColor: colors.background }]}>
                    <View
                      style={[
                        styles.heatFill,
                        {
                          width: `${Math.round(ratio * 100)}%`,
                          backgroundColor:
                            ratio > 0.75 ? colors.primary : ratio > 0.35 ? colors.planned : colors.success,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={{
                      width: 68,
                      textAlign: 'right',
                      color: colors.textPrimary,
                      fontWeight: '700',
                      fontSize: fs(12),
                    }}
                  >
                    {formatMinutes(slot.actual)}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15), marginBottom: 10 }]}>
              Maiores causas de desvio
            </Text>
            {reasonStats.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                Nenhum motivo registrado neste período.
              </Text>
            ) : (
              reasonStats.map((r) => (
                <View key={r.reason} style={styles.reasonRow}>
                  <Text style={{ color: colors.textPrimary, fontSize: fs(13), flex: 1 }}>{r.reason}</Text>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(13) }}>{r.count}x</Text>
                </View>
              ))
            )}
          </View>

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
                  <View key={item.name} style={styles.energyRow}>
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
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20, gap: 16, paddingBottom: 130 },
  title: { fontWeight: '800' },
  subtitle: { marginTop: -10 },
  periodRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  heroCard: { borderRadius: 16, padding: 20, borderWidth: 1, alignItems: 'center' },
  heroLabel: { fontWeight: '600' },
  heroScore: { fontWeight: '900', marginVertical: 6 },
  heroCaption: { textAlign: 'center', lineHeight: 19 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  sectionTitle: { fontWeight: '700' },
  catItem: { marginBottom: 14 },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  barBg: { height: 8, borderRadius: 99, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 99 },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  heatTrack: { flex: 1, height: 10, borderRadius: 99, overflow: 'hidden' },
  heatFill: { height: '100%', borderRadius: 99 },
  reasonRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#252A34' },
  energyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#252A34' },
});