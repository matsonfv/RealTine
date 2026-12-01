import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useRoutine } from '../contexts/RoutineContext';
import { storageService } from '../services/storageService';
import { COLORS } from '../theme/colors';
import CustomButton from '../components/CustomButton';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { syncing } = useRoutine();

  async function handleClearCache() {
    await storageService.clearUserCache(user?.id);
    Alert.alert('Cache limpo', 'O cache local foi reiniciado. Os dados da nuvem continuam seguros.');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.title}>Perfil e Conta</Text>

        <View style={styles.card}>
          <Ionicons name="person-circle-outline" size={48} color={COLORS.primary} />
          <Text style={styles.name}>
            {user?.user_metadata?.display_name || 'Usuário RealTine'}
          </Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.syncRow}>
            <Ionicons name="cloud-done-outline" size={16} color={COLORS.success} />
            <Text style={styles.syncText}>
              {syncing ? 'Sincronizando...' : 'Realtime + AsyncStorage ativos'}
            </Text>
          </View>
        </View>

        <CustomButton
          title="Limpar cache local"
          variant="outline"
          onPress={handleClearCache}
          style={{ marginBottom: 12 }}
        />

        <CustomButton title="Sair da conta" variant="danger" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, padding: 20 },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800', marginBottom: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 24,
  },
  name: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800', marginTop: 10 },
  email: { color: COLORS.textSecondary, fontSize: 14, marginTop: 4 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  syncText: { color: COLORS.success, fontSize: 12, fontWeight: '600' },
});