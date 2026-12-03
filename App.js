import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext';
import { ThemeProvider } from './src/contexts/ThemeContext';
import { RoutineProvider } from './src/contexts/RoutineContext';
import { IntroProvider, useIntro } from './src/contexts/IntroContext';
import AppNavigator from './src/navigation/AppNavigator';
import SplashIntro from './src/components/SplashIntro';

function RootGate() {
  const { introFinished, introKey, finishIntro } = useIntro();
  const appOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (introFinished) {
      appOpacity.setValue(0);
      Animated.timing(appOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }).start();
    }
  }, [introFinished, appOpacity]);

  // Enquanto a animacao de 3s nao terminar, o AppNavigator NAO e montado
  if (!introFinished) {
    return <SplashIntro key={introKey} onFinish={finishIntro} />;
  }

  return (
    <Animated.View style={{ flex: 1, opacity: appOpacity, backgroundColor: '#08090C' }}>
      <AppNavigator />
    </Animated.View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <IntroProvider>
        <AuthProvider>
          <ThemeProvider>
            <RoutineProvider>
              <View style={{ flex: 1, backgroundColor: '#000000' }}>
                <StatusBar style="light" />
                <RootGate />
              </View>
            </RoutineProvider>
          </ThemeProvider>
        </AuthProvider>
      </IntroProvider>
    </SafeAreaProvider>
  );
}