import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { formatFriendlyDate, getTodayISO } from '../utils/helpers';

export default function DateSelector({ selectedDate, onPrev, onNext, onToday }) {
  const { colors, fs } = useTheme();
  const isToday = selectedDate === getTodayISO();

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <TouchableOpacity onPress={onPrev} style={styles.arrowBtn} accessibilityLabel="Dia anterior">
        <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
      </TouchableOpacity>

      <TouchableOpacity onPress={onToday} style={styles.center} activeOpacity={0.7}>
        <Text style={[styles.dateText, { color: colors.textPrimary, fontSize: fs(14) }]}>
          {formatFriendlyDate(selectedDate)}
        </Text>
        <Text style={[styles.subText, { color: isToday ? colors.primary : colors.textSecondary, fontSize: fs(11) }]}>
          {isToday ? selectedDate : `${selectedDate} • toque p/ voltar a Hoje`}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={onNext} style={styles.arrowBtn} accessibilityLabel="Próximo dia">
        <Ionicons name="chevron-forward" size={20} color={colors.textPrimary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  arrowBtn: { padding: 6 },
  center: { alignItems: 'center', flex: 1 },
  dateText: { fontWeight: '800' },
  subText: { fontWeight: '600', marginTop: 1 },
});