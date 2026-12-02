import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { calculateRealismIndex, formatMinutes } from '../utils/helpers';
import AnimatedScreen from '../components/AnimatedScreen';

export default function InsightsScreen() {
  const { blocks, syncing, refreshBlocks } = useRoutine();
  const { colors } = useTheme();
  const realism = calculateRealismIndex(blocks);

  const reasonCounts = blocks.reduce((acc, item) => {
    if (item.deviation_reason) {
      acc[item.deviation_reason] = (acc[item.deviation_reason] || 0) + 1;
    }
    return acc;
  }, {});

  const rankedReasons = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]);
  const unplannedCount = blocks.filter((b) => b.status === 'unplanned').length;
  const totalReal = blocks.reduce((sum, b) => sum + (Number(b.actual_minutes) || 0), 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={syncing} onRefresh={refreshBlocks} tintColor={colors.primary} />
          }
        >
          <Text style={[styles.title, { color: colors.textPrimary }]}>Diagnóstico Real</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Resumo consolidado de todos os registros salvos
          </Text>

          <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>Índice de Realismo Geral</Text>
            <Text style={[styles.heroValue, { color: colors.success }]}>{realism}%</Text>
            <Text style={[styles.heroDesc, { color: colors.textSecondary }]}>
              Mede o quão próximo o seu planejamento está da execução real.
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.statNum, { color: colors.textPrimary }]}>{blocks.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Blocos Totais</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.statNum, { color: colors.warning }]}>{unplannedCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Não Planejados</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.statNum, { color: colors.primary }]}>{formatMinutes(totalReal)}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Tempo Real</Text>
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Maiores Causas de Desvio</Text>
            {rankedReasons.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Nenhum motivo de desvio marcado ainda. Pare um cronômetro com desvio ou toque em um bloco para registrar.
              </Text>
            ) : (
              rankedReasons.map(([reason, count]) => (
                <View key={reason} style={[styles.reasonRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.reasonName, { color: colors.textPrimary }]}>{reason}</Text>
                  <Text style={[styles.reasonCount, { color: colors.primary }]}>{count}x</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 140 },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4, marginBottom: 20 },
  heroCard: { borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
  heroLabel: { fontSize: 13, fontWeight: '600' },
  heroValue: { fontSize: 42, fontWeight: '900', marginVertical: 4 },
  heroDesc: { fontSize: 13, lineHeight: 19 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statBox: { flex: 1, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1 },
  statNum: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 4, textAlign: 'center' },
  section: { borderRadius: 16, padding: 16, borderWidth: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  emptyText: { fontSize: 13, lineHeight: 20 },
  reasonRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1 },
  reasonName: { fontSize: 14 },
  reasonCount: { fontWeight: '800' },
});