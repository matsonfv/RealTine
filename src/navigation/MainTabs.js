import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import TodayScreen from '../screens/TodayScreen';
import CompareScreen from '../screens/CompareScreen';
import InsightsScreen from '../screens/InsightsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import TineFloatingButton from '../components/TineFloatingButton';

const Tab = createBottomTabNavigator();
const EmptyActionScreen = () => null;

// Botao central "Hoje" com efeito de salto elastico + halo luminoso ao ser selecionado
function CenterTodayButton({ onPress, accessibilityState }) {
  const { colors, fs } = useTheme();
  const focused = accessibilityState?.selected;

  const [scale] = useState(() => new Animated.Value(focused ? 1.06 : 1));
  const [haloOpacity] = useState(() => new Animated.Value(focused ? 1 : 0));
  const [haloScale] = useState(() => new Animated.Value(focused ? 1.18 : 0.9));

  useEffect(() => {
    if (focused) {
      Animated.parallel([
        Animated.sequence([
          Animated.spring(scale, { toValue: 1.16, friction: 4, tension: 140, useNativeDriver: true }),
          Animated.spring(scale, { toValue: 1.05, friction: 5, useNativeDriver: true }),
        ]),
        Animated.timing(haloOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.spring(haloScale, { toValue: 1.2, friction: 5, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: true }),
        Animated.timing(haloOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(haloScale, { toValue: 0.9, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [focused, haloOpacity, haloScale, scale]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.centerSlot}
      accessibilityRole="button"
      accessibilityLabel="Ir para Hoje"
    >
      <View style={styles.pillWrap}>
        {/* Halo sutil ao redor do botao quando selecionado */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              borderColor: colors.primary,
              backgroundColor: `${colors.primary}22`,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.centerPill,
            {
              backgroundColor: focused ? colors.primary : colors.surface,
              borderColor: focused ? colors.background : colors.border,
              transform: [{ scale }],
            },
          ]}
        >
          <Ionicons
            name={focused ? 'today' : 'today-outline'}
            size={21}
            color={focused ? '#FFFFFF' : colors.textSecondary}
          />
        </Animated.View>
      </View>

      <Text
        style={[
          styles.centerLabel,
          { color: focused ? colors.primary : colors.textSecondary, fontSize: fs(11) },
        ]}
      >
        Hoje
      </Text>
    </TouchableOpacity>
  );
}

export default function MainTabs({ navigation }) {
  const { colors, fs } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        initialRouteName="Hoje"
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 68,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarLabelStyle: { fontSize: fs(11), fontWeight: '600' },
          tabBarIcon: ({ color, size }) => {
            const icons = {
              Espelho: 'git-compare-outline',
              Resumo: 'stats-chart-outline',
              Novo: 'add-circle-outline',
              Perfil: 'person-outline',
            };
            return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Espelho" component={CompareScreen} />
        <Tab.Screen name="Resumo" component={InsightsScreen} />

        <Tab.Screen
          name="Hoje"
          component={TodayScreen}
          options={{ tabBarButton: (props) => <CenterTodayButton {...props} /> }}
        />

        <Tab.Screen
          name="Novo"
          component={EmptyActionScreen}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              navigation.navigate('CreateActivity', { mode: 'planned' });
            },
          }}
        />

        <Tab.Screen name="Perfil" component={ProfileScreen} />
      </Tab.Navigator>

      <TineFloatingButton onPress={() => navigation.navigate('TineChat')} />
    </View>
  );
}

const styles = StyleSheet.create({
  centerSlot: { top: -14, alignItems: 'center', justifyContent: 'center', flex: 1 },
  pillWrap: { alignItems: 'center', justifyContent: 'center', width: 54, height: 54 },
  halo: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
  },
  centerPill: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  centerLabel: { fontWeight: '700', marginTop: 2 },
});