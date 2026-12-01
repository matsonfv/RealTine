import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import TodayScreen from '../screens/TodayScreen';
import CompareScreen from '../screens/CompareScreen';
import InsightsScreen from '../screens/InsightsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import TineFloatingButton from '../components/TineFloatingButton';

const Tab = createBottomTabNavigator();

export default function MainTabs({ navigation }) {
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: COLORS.surface,
            borderTopColor: COLORS.border,
            height: 66,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textSecondary,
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

      {/* Botao flutuante da Tine sempre disponivel no canto inferior direito */}
      <TineFloatingButton onPress={() => navigation.navigate('TineChat')} />
    </View>
  );
}