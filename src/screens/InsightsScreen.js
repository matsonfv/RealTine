import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoutine } from '../contexts/RoutineContext';
import { COLORS } from '../theme/colors';
import { calculateRealismIndex, formatMinutes } from '../utils/helpers';

export default function InsightsScreen() {
  const { blocks } = useRoutine();
  const realism = calculateRealismIndex(blocks);

  // Agrupa frequencia dos motivos de desvio registrados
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
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Diagnóstico Real</Text>
        <Text style={styles.subtitle}>Resumo consolidado de todos os registros salvos</Text>

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Índice de Realismo Geral</Text>
          <Text style={styles.heroValue}>{realism}%</Text>
          <Text style={styles.heroDesc}>
            Mede o quão próximo o seu planejamento está da execução real.
          </Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{blocks.length}</Text>
            <Text style={styles.statLabel}>Blocos Totais</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: COLORS.warning }]}>{unplannedCount}</Text>
            <Text style={styles.statLabel}>Não Planejados</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: COLORS.primary }]}>
              {formatMinutes(totalReal)}
            </Text>
            <Text style={styles.statLabel}>Tempo Real</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Maiores Causas de Desvio</Text>
          {rankedReasons.length === 0 ? (
            <Text style={styles.emptyText}>
              Nenhum motivo de desvio marcado ainda. Toque em um bloco na aba Hoje para registrar o porquê de atrasos ou imprevistos.
            </Text>
          ) : (
            rankedReasons.map(([reason, count]) => (
              <View key={reason} style={styles.reasonRow}>
                <Text style={styles.reasonName}>{reason}</Text>
                <Text style={styles.reasonCount}>{count}x</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 140 },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 20 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  heroLabel: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  heroValue: { color: COLORS.success, fontSize: 42, fontWeight: '900', marginVertical: 4 },
  heroDesc: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNum: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  statLabel: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4, textAlign: 'center' },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 12 },
  emptyText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 20 },
  reasonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  reasonName: { color: COLORS.textPrimary, fontSize: 14 },
  reasonCount: { color: COLORS.primary, fontWeight: '800' },
});