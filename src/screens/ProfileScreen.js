import React from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { useRoutine } from '../contexts/RoutineContext';
import { AVATAR_ICONS, THEME_PRESETS, useTheme } from '../contexts/ThemeContext';
import { storageService } from '../services/storageService';
import CustomButton from '../components/CustomButton';
import AnimatedScreen from '../components/AnimatedScreen';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { syncing, refreshBlocks } = useRoutine();
  const { colors, accentColor, avatar, changeAccentColor, changeAvatar } = useTheme();

  async function handlePickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permissão necessária', 'Autorize o acesso à galeria para escolher uma foto.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      const photoValue = asset.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset.uri;
      await changeAvatar('photo', photoValue);
    }
  }

  async function handleRefreshApp() {
    await refreshBlocks();
    Alert.alert('App atualizado', 'Seus dados foram sincronizados com sucesso.');
  }

  async function handleClearCache() {
    await storageService.clearUserCache(user?.id);
    await refreshBlocks();
    Alert.alert('Cache atualizado', 'Cache local limpo e recarregado da nuvem.');
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Perfil e Aparência</Text>

          {/* Card do Usuario + Foto/Icone atual */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {avatar.type === 'photo' ? (
              <Image
                source={{ uri: avatar.value }}
                style={[styles.avatarPhoto, { borderColor: colors.primary }]}
              />
            ) : (
              <View style={[styles.avatarCircle, { backgroundColor: colors.background, borderColor: colors.primary }]}>
                <Ionicons name={avatar.value} size={44} color={colors.primary} />
              </View>
            )}

            <Text style={[styles.name, { color: colors.textPrimary }]}>
              {user?.user_metadata?.display_name || 'Usuário RealTine'}
            </Text>
            <Text style={[styles.email, { color: colors.textSecondary }]}>{user?.email}</Text>

            <TouchableOpacity
              onPress={handlePickPhoto}
              style={[styles.photoBtn, { borderColor: colors.primary, backgroundColor: `${colors.primary}20` }]}
            >
              <Ionicons name="image-outline" size={16} color={colors.primary} />
              <Text style={[styles.photoBtnText, { color: colors.primary }]}>
                Escolher foto da galeria
              </Text>
            </TouchableOpacity>
          </View>

          {/* Seletor de Icones Predefinidos */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Ou escolha um ícone predefinido
            </Text>
            <View style={styles.iconsGrid}>
              {AVATAR_ICONS.map((iconName) => {
                const selected = avatar.type === 'icon' && avatar.value === iconName;
                return (
                  <TouchableOpacity
                    key={iconName}
                    onPress={() => changeAvatar('icon', iconName)}
                    style={[
                      styles.iconChoice,
                      {
                        backgroundColor: colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={iconName}
                      size={24}
                      color={selected ? colors.primary : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Seletor de Cores do Aplicativo */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Cor principal do aplicativo
            </Text>
            <View style={styles.colorsGrid}>
              {THEME_PRESETS.map((preset) => {
                const active = accentColor === preset.hex;
                return (
                  <TouchableOpacity
                    key={preset.hex}
                    onPress={() => changeAccentColor(preset.hex)}
                    style={[
                      styles.colorChip,
                      {
                        backgroundColor: colors.background,
                        borderColor: active ? preset.hex : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.colorDot, { backgroundColor: preset.hex }]} />
                    <Text style={[styles.colorName, { color: colors.textPrimary }]}>
                      {preset.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Acoes de Atualizacao e Sessao */}
          <CustomButton
            title={syncing ? 'Atualizando informações...' : 'Atualizar dados do app'}
            onPress={handleRefreshApp}
            loading={syncing}
            style={{ marginBottom: 10 }}
          />
          <CustomButton
            title="Limpar e recarregar cache local"
            variant="outline"
            onPress={handleClearCache}
            style={{ marginBottom: 10 }}
          />
          <CustomButton title="Sair da conta" variant="danger" onPress={signOut} />
        </ScrollView>
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20, paddingBottom: 140 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 18 },
  card: { borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, marginBottom: 16 },
  avatarPhoto: { width: 82, height: 82, borderRadius: 41, borderWidth: 2 },
  avatarCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 18, fontWeight: '800', marginTop: 10 },
  email: { fontSize: 13, marginTop: 2 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  photoBtnText: { fontSize: 13, fontWeight: '700' },
  section: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  iconsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconChoice: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  colorDot: { width: 14, height: 14, borderRadius: 7 },
  colorName: { fontSize: 12, fontWeight: '600' },
});