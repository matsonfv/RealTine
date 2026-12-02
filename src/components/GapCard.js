import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatMinutes } from '../utils/helpers';

export default function GapCard({ gap, onFillGap }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: `${colors.surface}90` }]}>
      <View style={styles.info}>
        <View style={styles.topRow}>
          <Ionicons name="time-outline" size={15} color={colors.warning} />
          <Text style={[styles.tag, { color: colors.warning }]}>
            LACUNA DETECTADA • {gap.start} – {gap.end}
          </Text>
        </View>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          {formatMinutes(gap.durationMinutes)} sem registro na sua linha do tempo
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onFillGap(gap)}
        style={[styles.btn, { backgroundColor: `${colors.primary}20`, borderColor: colors.primary }]}
      >
        <Text style={[styles.btnText, { color: colors.primary }]}>Preencher</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  info: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 },
  tag: { fontSize: 11, fontWeight: '800' },
  desc: { fontSize: 12 },
  btn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  btnText: { fontSize: 12, fontWeight: '700' },
});