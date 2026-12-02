import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext';
import { ThemeProvider } from './src/contexts/ThemeContext';
import { RoutineProvider } from './src/contexts/RoutineContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <RoutineProvider>
            <StatusBar style="light" />
            <AppNavigator />
          </RoutineProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}