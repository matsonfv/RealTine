import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { formatMinutes, formatSecondsClock } from '../utils/helpers';
import CategoryBadge from './CategoryBadge';

// Card reutilizavel de atividade com cronometro ao vivo e comparativo planejado vs real
export default function ActivityCard({ item, onPress, onStartTimer, onStopTimer }) {
  const isRunning = item.status === 'running' && !!item.timer_started_at;
  const [liveSeconds, setLiveSeconds] = useState(0);

  // Atualiza o relogio visual a cada segundo enquanto o timer estiver rodando
  useEffect(() => {
    if (!isRunning) {
      setLiveSeconds(0);
      return;
    }

    const computeElapsed = () => {
      const started = new Date(item.timer_started_at).getTime();
      const baseSeconds = (Number(item.actual_minutes) || 0) * 60;
      const diffSeconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
      setLiveSeconds(baseSeconds + diffSeconds);
    };

    computeElapsed();
    const interval = setInterval(computeElapsed, 1000);
    return () => clearInterval(interval);
  }, [isRunning, item.timer_started_at, item.actual_minutes]);

  const diff = (Number(item.actual_minutes) || 0) - (Number(item.planned_minutes) || 0);
  const statusColor =
    isRunning
      ? COLORS.primary
      : item.status === 'unplanned'
      ? COLORS.warning
      : diff > Math.max(5, item.planned_minutes * 0.15)
      ? COLORS.danger
      : item.actual_minutes > 0
      ? COLORS.success
      : COLORS.planned;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, isRunning && styles.runningCard]}
    >
      <View style={styles.topRow}>
        <View style={styles.metaRow}>
          <Text style={styles.hour}>{item.planned_start || '--:--'}</Text>
          <CategoryBadge label={item.category} color={item.category_color} />
        </View>

        <TouchableOpacity
          onPress={() => (isRunning ? onStopTimer(item.id) : onStartTimer(item.id))}
          style={[styles.timerBtn, isRunning && styles.timerBtnActive]}
        >
          <Ionicons
            name={isRunning ? 'stop' : 'play'}
            size={16}
            color={COLORS.textPrimary}
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>{item.title}</Text>

      <View style={styles.metricsRow}>
        <Text style={styles.plannedText}>
          Planejado: {formatMinutes(item.planned_minutes)}
        </Text>
        <Text style={[styles.realText, { color: statusColor }]}>
          {isRunning
            ? `Ao vivo: ${formatSecondsClock(liveSeconds)}`
            : `Real: ${formatMinutes(item.actual_minutes)}`}
        </Text>
      </View>

      {item.deviation_reason ? (
        <Text style={styles.reasonText}>Desvio: {item.deviation_reason}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  runningCard: {
    borderColor: COLORS.primary,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hour: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  timerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerBtnActive: {
    backgroundColor: COLORS.primary,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plannedText: {
    color: COLORS.planned,
    fontSize: 13,
    fontWeight: '600',
  },
  realText: {
    fontSize: 13,
    fontWeight: '700',
  },
  reasonText: {
    marginTop: 8,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontStyle: 'italic',
  },
});