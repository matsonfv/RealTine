import React from 'react';
import { Text, View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import AuthStack from './AuthStack';
import MainTabs from './MainTabs';
import ActivityDetailScreen from '../screens/ActivityDetailScreen';
import CreateActivityScreen from '../screens/CreateActivityScreen';
import TineChatScreen from '../screens/TineChatScreen';
import CleanLoader from '../components/CleanLoader';
import TineAvatar from '../components/TineAvatar';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();

  const navTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      primary: colors.primary,
    },
  };

  if (loading) {
    return <CleanLoader label="Preparando sua rotina..." mode="fullscreen" />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      {user ? (
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.textPrimary,
            headerTitleStyle: { fontWeight: '700' },
            animation: 'slide_from_right',
            animationDuration: 260,
          }}
        >
          <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen
            name="ActivityDetail"
            component={ActivityDetailScreen}
            options={{ title: 'Detalhes' }}
          />
          <Stack.Screen
            name="CreateActivity"
            component={CreateActivityScreen}
            options={{ title: 'Nova atividade', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="TineChat"
            component={TineChatScreen}
            options={{
              presentation: 'modal',
              animation: 'fade_from_bottom',
              headerTitle: () => (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                  <TineAvatar size={28} />
                  <View>
                    <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: 15 }}>
                      Tine
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                      Sua assistente de rotina
                    </Text>
                  </View>
                </View>
              ),
            }}
          />
        </Stack.Navigator>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}