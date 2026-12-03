import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import CustomButton from '../../components/CustomButton';
import TechGridBackground from '../../components/TechGridBackground';
import MotivationalCarousel from '../../components/MotivationalCarousel';
import CleanLoader from '../../components/CleanLoader';

export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const { colors, fs } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert('Ops!', 'Coloque seu e-mail e sua senha para entrar.');
      return;
    }

    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);

    if (error) {
      Alert.alert('Não deu pra entrar', error.message);
    }
  }

  return (
    <View style={styles.root}>
      <TechGridBackground />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <View style={styles.brandBox}>
            <Text style={[styles.logo, { color: colors.textPrimary, fontSize: fs(40) }]}>
              Real<Text style={{ color: colors.primary }}>Tine</Text>
            </Text>
            <MotivationalCarousel />
          </View>

          <View style={styles.card}>
            {/* Reflexo sutil da luz do topo na borda superior do card */}
            <LinearGradient
              colors={['transparent', `${colors.primary}CC`, 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topRimGlow}
            />

            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>E-mail</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: '#0B0D12',
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  fontSize: fs(15),
                },
              ]}
              placeholder="voce@email.com"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>Senha</Text>
            <View
              style={[
                styles.passwordWrapper,
                { backgroundColor: '#0B0D12', borderColor: colors.border },
              ]}
            >
              <TextInput
                style={[styles.passwordInput, { color: colors.textPrimary, fontSize: fs(15) }]}
                placeholder="Sua senha"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <CustomButton title="Entrar" onPress={handleLogin} style={{ marginTop: 8 }} />

            <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.linkBtn}>
              <Text style={[styles.linkText, { color: colors.textSecondary, fontSize: fs(14) }]}>
                Primeira vez aqui?{' '}
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Criar conta</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {submitting ? <CleanLoader label="Entrando..." mode="overlay" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08090C' },
  safe: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 22 },
  brandBox: { marginBottom: 24 },
  logo: { fontWeight: '900', letterSpacing: -1 },
  card: {
    backgroundColor: 'rgba(17, 20, 27, 0.92)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    gap: 10,
    overflow: 'hidden',
  },
  topRimGlow: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
  },
  label: { fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13 },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingRight: 10,
  },
  passwordInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 13 },
  eyeBtn: { padding: 6 },
  linkBtn: { marginTop: 12, alignItems: 'center' },
  linkText: { fontWeight: '500' },
});