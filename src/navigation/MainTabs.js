import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import TodayScreen from '../screens/TodayScreen';
import CompareScreen from '../screens/CompareScreen';
import InsightsScreen from '../screens/InsightsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import TineFloatingButton from '../components/TineFloatingButton';

const Tab = createBottomTabNavigator();

export default function MainTabs({ navigation }) {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 66,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarIcon: ({ color, size }) => {
            const icons = {
              Hoje: 'today-outline',
              Espelho: 'git-compare-outline',
              Análise: 'stats-chart-outline',
              Perfil: 'person-outline',
            };
            return <Ionicons name={icons[route.name]} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Hoje" component={TodayScreen} />
        <Tab.Screen name="Espelho" component={CompareScreen} />
        <Tab.Screen name="Análise" component={InsightsScreen} />
        <Tab.Screen name="Perfil" component={ProfileScreen} />
      </Tab.Navigator>

      <TineFloatingButton onPress={() => navigation.navigate('TineChat')} />
    </View>
  );
}