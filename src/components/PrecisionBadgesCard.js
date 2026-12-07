import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export default function PrecisionBadgesCard({ stats }) {
  const { colors, fs } = useTheme();
  const unlockedCount = stats.badges.filter((b) => b.unlocked).length;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Ionicons name="ribbon-outline" size={19} color={colors.primary} />
          <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(15) }]}>
            Precisão & Conquistas
          </Text>
        </View>
        <View style={[styles.streakPill, { backgroundColor: `${colors.primary}22`, borderColor: colors.primary }]}>
          <Ionicons name="flame" size={13} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(11) }}>
            {stats.streak}d sequência
          </Text>
        </View>
      </View>

      <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 8 }}>
        Nível {stats.level} • {stats.xp} pts de precisão ({unlockedCount}/{stats.badges.length} selos)
      </Text>

      <View style={[styles.track, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.fill,
            { width: `${stats.levelProgress}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>

      <View style={styles.grid}>
        {stats.badges.map((badge) => (
          <View
            key={badge.id}
            style={[
              styles.badgeBox,
              {
                backgroundColor: badge.unlocked ? `${colors.success}16` : colors.background,
                borderColor: badge.unlocked ? colors.success : colors.border,
                opacity: badge.unlocked ? 1 : 0.55,
              },
            ]}
          >
            <Ionicons
              name={badge.icon}
              size={20}
              color={badge.unlocked ? colors.success : colors.textSecondary}
            />
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: fs(11),
                textAlign: 'center',
                marginTop: 4,
              }}
              numberOfLines={1}
            >
              {badge.title}
            </Text>
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: fs(10),
                textAlign: 'center',
                marginTop: 2,
              }}
              numberOfLines={2}
            >
              {badge.desc}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { fontWeight: '800' },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
  },
  track: { height: 7, borderRadius: 99, overflow: 'hidden', marginBottom: 14 },
  fill: { height: '100%', borderRadius: 99 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badgeBox: {
    width: '48%',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
});