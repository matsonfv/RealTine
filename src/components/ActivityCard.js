import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatMinutes, formatSecondsClock, getBlockDivergence } from '../utils/helpers';
import CategoryBadge from './CategoryBadge';

export default function ActivityCard({ item, onPress, onStartTimer, onStopTimer }) {
  const { colors } = useTheme();
  const isRunning = item.status === 'running' && !!item.timer_started_at;
  const [liveSeconds, setLiveSeconds] = useState(0);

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

  const divergence = getBlockDivergence(item);
  const statusColor = isRunning
    ? colors.primary
    : divergence.type === 'unplanned'
    ? colors.warning
    : divergence.type === 'overrun'
    ? colors.danger
    : divergence.type === 'exact' || divergence.type === 'saved'
    ? colors.success
    : colors.planned;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: isRunning ? colors.primary : colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.metaRow}>
          <Text style={[styles.hour, { color: colors.textSecondary }]}>{item.planned_start || '--:--'}</Text>
          <CategoryBadge label={item.category} color={item.category_color} />
        </View>

        <TouchableOpacity
          onPress={() => (isRunning ? onStopTimer(item.id) : onStartTimer(item.id))}
          style={[
            styles.timerBtn,
            { backgroundColor: isRunning ? colors.primary : colors.surfaceLight },
          ]}
        >
          <Ionicons name={isRunning ? 'stop' : 'play'} size={16} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <Text style={[styles.title, { color: colors.textPrimary }]}>{item.title}</Text>

      <View style={styles.metricsRow}>
        <Text style={[styles.plannedText, { color: colors.planned }]}>
          Planejado: {formatMinutes(item.planned_minutes)}
        </Text>
        <Text style={[styles.realText, { color: statusColor }]}>
          {isRunning
            ? `Ao vivo: ${formatSecondsClock(liveSeconds)}`
            : `Real: ${formatMinutes(item.actual_minutes)}`}
        </Text>
      </View>

      {item.deviation_reason ? (
        <Text style={[styles.reasonText, { color: colors.textSecondary }]}>
          Desvio: {item.deviation_reason}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hour: { fontSize: 13, fontWeight: '700' },
  timerBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plannedText: { fontSize: 13, fontWeight: '600' },
  realText: { fontSize: 13, fontWeight: '700' },
  reasonText: { marginTop: 8, fontSize: 12, fontStyle: 'italic' },
});