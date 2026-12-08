import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { ENERGY_LEVELS } from '../data/defaultData';
import { formatMinutes, formatSecondsClock, getBlockDivergence } from '../utils/helpers';
import CategoryBadge from './CategoryBadge';

export default function ActivityCard({ item, onPress, onStartTimer, onStopTimer }) {
  const { colors, fs } = useTheme();
  const isRunning = item.status === 'running' && !!item.timer_started_at;
  const isParallel = (item.execution_mode || 'focused') === 'parallel';
  const isAtPlannedLimit =
    item.status === 'completed' &&
    Number(item.planned_minutes) > 0 &&
    Number(item.actual_minutes) >= Number(item.planned_minutes);
  const [clockNow, setClockNow] = useState(0);

  useEffect(() => {
    if (!isRunning) return undefined;
    const interval = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const liveSeconds = isRunning
    ? (Number(item.actual_minutes) || 0) * 60 +
      Math.max(0, Math.floor((clockNow - new Date(item.timer_started_at).getTime()) / 1000))
    : 0;

  const divergence = getBlockDivergence(item);
  const energyInfo = ENERGY_LEVELS.find((e) => e.value === Number(item.energy_level));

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
          <Text style={[styles.hour, { color: colors.textSecondary, fontSize: fs(13) }]}>
            {item.planned_start || '--:--'}
          </Text>
          <CategoryBadge label={item.category} color={item.category_color} />
          {isParallel ? (
            <View style={[styles.parallelTag, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Ionicons name="layers-outline" size={11} color={colors.textSecondary} />
              <Text style={{ color: colors.textSecondary, fontSize: fs(10), fontWeight: '700' }}>
                Paralela
              </Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={() => (isRunning ? onStopTimer(item.id) : onStartTimer(item.id))}
          disabled={isAtPlannedLimit}
          style={[
            styles.timerBtn,
            { backgroundColor: isRunning ? colors.primary : colors.surfaceLight, opacity: isAtPlannedLimit ? 0.65 : 1 },
          ]}
        >
          <Ionicons
            name={isRunning ? 'stop' : isAtPlannedLimit ? 'checkmark' : 'play'}
            size={16}
            color={colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(16) }]}>{item.title}</Text>

      <View style={styles.metricsRow}>
        <Text style={[styles.plannedText, { color: colors.planned, fontSize: fs(13) }]}>
          Previsto: {formatMinutes(item.planned_minutes)}
        </Text>
        <Text style={[styles.realText, { color: statusColor, fontSize: fs(13) }]}>
          {isRunning
            ? `Ao vivo: ${formatSecondsClock(liveSeconds)}`
            : `Feito: ${formatMinutes(item.actual_minutes)}`}
        </Text>
      </View>

      {(energyInfo || item.mood_tag || item.deviation_reason) ? (
        <View style={styles.footerRow}>
          {energyInfo ? (
            <View style={styles.energyPill}>
              <Ionicons name={energyInfo.icon} size={13} color={energyInfo.color} />
              <Text style={{ color: energyInfo.color, fontSize: fs(11), fontWeight: '700' }}>
                {energyInfo.label}
              </Text>
            </View>
          ) : null}
          {item.mood_tag ? (
            <Text style={{ color: colors.textSecondary, fontSize: fs(11), fontWeight: '600' }}>
              • {item.mood_tag}
            </Text>
          ) : null}
          {item.deviation_reason ? (
            <Text style={[styles.reasonText, { color: colors.textSecondary, fontSize: fs(11) }]} numberOfLines={1}>
              • {item.deviation_reason}
            </Text>
          ) : null}
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 },
  hour: { fontWeight: '700' },
  parallelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  timerBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700', marginBottom: 10 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plannedText: { fontWeight: '600' },
  realText: { fontWeight: '700' },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  energyPill: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  reasonText: { fontStyle: 'italic', flexShrink: 1 },
});