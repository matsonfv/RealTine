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

export default function RegisterScreen({ navigation }) {
  const { signUp } = useAuth();
  const { colors, fs } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleRegister() {
    if (!name.trim() || !email.trim() || password.length < 6) {
      Alert.alert(
        'Quase lá!',
        'Preencha seu nome, um e-mail válido e uma senha com pelo menos 6 caracteres.'
      );
      return;
    }

    setSubmitting(true);
    const { data, error } = await signUp(email, password, name);
    setSubmitting(false);

    if (error) {
      Alert.alert('Erro ao criar conta', error.message);
      return;
    }

    if (!data?.session) {
      Alert.alert(
        'Conta criada!',
        'Confirme seu e-mail (ou desative a confirmação no Supabase) para entrar.',
        [{ text: 'Ir pro login', onPress: () => navigation.navigate('Login') }]
      );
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
            <Text style={[styles.logo, { color: colors.textPrimary, fontSize: fs(36) }]}>
              Real<Text style={{ color: colors.primary }}>Tine</Text>
            </Text>
            <MotivationalCarousel />
          </View>

          <View style={styles.card}>
            <LinearGradient
              colors={['transparent', `${colors.primary}CC`, 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topRimGlow}
            />

            <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: fs(20) }]}>
              Criar sua conta
            </Text>
            <Text style={[styles.cardSub, { color: colors.textSecondary, fontSize: fs(13) }]}>
              Tudo privado: só você acessa sua rotina.
            </Text>

            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>
              Como quer ser chamado?
            </Text>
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
              placeholder="Seu nome ou apelido"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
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

            <Text style={[styles.label, { color: colors.textSecondary, fontSize: fs(13) }]}>
              Senha (mín. 6 caracteres)
            </Text>
            <View
              style={[
                styles.passwordWrapper,
                { backgroundColor: '#0B0D12', borderColor: colors.border },
              ]}
            >
              <TextInput
                style={[styles.passwordInput, { color: colors.textPrimary, fontSize: fs(15) }]}
                placeholder="Crie uma senha"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword((p) => !p)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <CustomButton title="Começar agora" onPress={handleRegister} style={{ marginTop: 8 }} />

            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.linkBtn}>
              <Text style={{ color: colors.primary, fontSize: fs(14), fontWeight: '600' }}>
                Já tenho conta • Voltar
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {submitting ? <CleanLoader label="Criando sua conta..." mode="overlay" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08090C' },
  safe: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 22 },
  brandBox: { marginBottom: 18 },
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
  cardTitle: { fontWeight: '800' },
  cardSub: { marginBottom: 4 },
  label: { fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingRight: 10,
  },
  passwordInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  eyeBtn: { padding: 6 },
  linkBtn: { marginTop: 10, alignItems: 'center' },
});