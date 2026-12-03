import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { useRoutine } from '../contexts/RoutineContext';
import {
  AVATAR_ICONS,
  FONT_SCALE_OPTIONS,
  THEME_PRESETS,
  useTheme,
} from '../contexts/ThemeContext';
import { storageService } from '../services/storageService';
import CustomButton from '../components/CustomButton';
import AnimatedScreen from '../components/AnimatedScreen';
import DeleteAccountModal from '../components/DeleteAccountModal';
import { useIntro } from '../contexts/IntroContext';

export default function ProfileScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const { syncing, refreshBlocks, scheduleSettings, updateScheduleSettings } = useRoutine();
  const { colors, accentColor, avatar, fontScale, fs, saveAllPreferences } = useTheme();
  const { replayIntro } = useIntro();

  // Estados de rascunho: selecionar icone/cor/fonte NAO sobrescreve nada ate clicar em "Salvar"
  const [draftColor, setDraftColor] = useState(accentColor);
  const [draftAvatar, setDraftAvatar] = useState(avatar);
  const [draftFontScale, setDraftFontScale] = useState(fontScale);

  const [dayStart, setDayStart] = useState(scheduleSettings.dayStartHour);
  const [dayEnd, setDayEnd] = useState(scheduleSettings.dayEndHour);
  const [limitHours, setLimitHours] = useState(String(Math.round(scheduleSettings.dailyLimitMinutes / 60)));

  const [saving, setSaving] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    setDraftColor(accentColor);
    setDraftAvatar(avatar);
    setDraftFontScale(fontScale);
  }, [accentColor, avatar, fontScale]);

  useEffect(() => {
    setDayStart(scheduleSettings.dayStartHour);
    setDayEnd(scheduleSettings.dayEndHour);
    setLimitHours(String(Math.round(scheduleSettings.dailyLimitMinutes / 60)));
  }, [scheduleSettings]);

  const hasUnsavedChanges =
    draftColor !== accentColor ||
    draftFontScale !== fontScale ||
    draftAvatar.type !== avatar.type ||
    draftAvatar.value !== avatar.value ||
    dayStart !== scheduleSettings.dayStartHour ||
    dayEnd !== scheduleSettings.dayEndHour ||
    Number(limitHours) * 60 !== scheduleSettings.dailyLimitMinutes;

  async function handlePickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permissão necessária', 'Libere o acesso à galeria pra escolher sua foto.');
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
      setDraftAvatar({ type: 'photo', value: photoValue });
    }
  }

  async function handleSaveProfile() {
    setSaving(true);
    await Promise.all([
      saveAllPreferences({
        nextColor: draftColor,
        nextAvatar: draftAvatar,
        nextFontScale: draftFontScale,
      }),
      updateScheduleSettings({
        dayStartHour: dayStart,
        dayEndHour: dayEnd,
        dailyLimitMinutes: Math.max(1, Number(limitHours) || 8) * 60,
      }),
    ]);
    setSaving(false);
    Alert.alert('Tudo salvo!', 'Suas alterações de perfil e rotina já estão aplicadas.');
  }

  async function handleClearRoutineCache() {
    await storageService.clearRoutineCacheOnly(user?.id);
    await refreshBlocks();
    replayIntro(); // Roda a animacao de abertura novamente ao reiniciar apos limpar o cache
  }

  function handleClearTineChat() {
    Alert.alert(
      'Apagar conversa com a Tine?',
      'Isso limpa apenas as mensagens trocadas no chat da Tine neste aparelho.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar chat',
          style: 'destructive',
          onPress: async () => {
            await storageService.clearTineHistory(user?.id);
            Alert.alert('Pronto', 'Histórico do chat da Tine apagado.');
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(25) }]}>
            Perfil e Ajustes
          </Text>

          {/* Card de Preview do Avatar */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {draftAvatar.type === 'photo' ? (
              <Image
                source={{ uri: draftAvatar.value }}
                style={[styles.avatarPhoto, { borderColor: draftColor }]}
              />
            ) : (
              <View style={[styles.avatarCircle, { backgroundColor: colors.background, borderColor: draftColor }]}>
                <Ionicons name={draftAvatar.value} size={44} color={draftColor} />
              </View>
            )}

            {hasUnsavedChanges ? (
              <Text style={[styles.previewTag, { color: colors.warning, fontSize: fs(11) }]}>
                Pré-visualização • clique em Salvar abaixo pra aplicar
              </Text>
            ) : null}

            <Text style={[styles.name, { color: colors.textPrimary, fontSize: fs(18) }]}>
              {user?.user_metadata?.display_name || 'Usuário RealTine'}
            </Text>
            <Text style={[styles.email, { color: colors.textSecondary, fontSize: fs(13) }]}>
              {user?.email}
            </Text>

            <View style={styles.photoActions}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                style={[styles.photoBtn, { borderColor: draftColor, backgroundColor: `${draftColor}20` }]}
              >
                <Ionicons name="image-outline" size={16} color={draftColor} />
                <Text style={{ color: draftColor, fontWeight: '700', fontSize: fs(12) }}>
                  Foto da galeria
                </Text>
              </TouchableOpacity>

              {avatar.type === 'photo' && draftAvatar.type === 'icon' ? (
                <TouchableOpacity
                  onPress={() => setDraftAvatar(avatar)}
                  style={[styles.photoBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.textSecondary, fontWeight: '600', fontSize: fs(12) }}>
                    Manter minha foto
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Icones Predefinidos (apenas pre-seleciona, nao substitui sem Salvar) */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Ícones predefinidos
            </Text>
            <View style={styles.iconsGrid}>
              {AVATAR_ICONS.map((iconName) => {
                const selected = draftAvatar.type === 'icon' && draftAvatar.value === iconName;
                return (
                  <TouchableOpacity
                    key={iconName}
                    onPress={() => setDraftAvatar({ type: 'icon', value: iconName })}
                    style={[
                      styles.iconChoice,
                      {
                        backgroundColor: colors.background,
                        borderColor: selected ? draftColor : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={iconName}
                      size={23}
                      color={selected ? draftColor : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Tamanho da Letra de todo o App */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Tamanho da letra no app
            </Text>
            <View style={styles.scaleRow}>
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = draftFontScale === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => setDraftFontScale(opt.value)}
                    style={[
                      styles.scaleBtn,
                      {
                        backgroundColor: active ? `${draftColor}22` : colors.background,
                        borderColor: active ? draftColor : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? draftColor : colors.textPrimary,
                        fontWeight: '700',
                        fontSize: Math.round(13 * opt.value),
                      }}
                    >
                      Aa {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Cor Principal */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Cor principal do aplicativo
            </Text>
            <View style={styles.colorsGrid}>
              {THEME_PRESETS.map((preset) => {
                const active = draftColor === preset.hex;
                return (
                  <TouchableOpacity
                    key={preset.hex}
                    onPress={() => setDraftColor(preset.hex)}
                    style={[
                      styles.colorChip,
                      { backgroundColor: colors.background, borderColor: active ? preset.hex : colors.border },
                    ]}
                  >
                    <View style={[styles.colorDot, { backgroundColor: preset.hex }]} />
                    <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: fs(12) }}>
                      {preset.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Janela Horaria e Limite Realista (Sprint 3) */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Sua janela diária e limite realista
            </Text>
            <View style={styles.scheduleRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 4 }}>Início</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) }]}
                  value={dayStart}
                  onChangeText={setDayStart}
                  placeholder="07:00"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 4 }}>Fim</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) }]}
                  value={dayEnd}
                  onChangeText={setDayEnd}
                  placeholder="23:00"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 4 }}>Limite (h)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) }]}
                  value={limitHours}
                  onChangeText={setLimitHours}
                  keyboardType="numeric"
                  placeholder="8"
                />
              </View>
            </View>
          </View>

          {/* Botao explicito para salvar tudo */}
          <CustomButton
            title={hasUnsavedChanges ? 'Salvar alterações' : 'Tudo salvo'}
            onPress={handleSaveProfile}
            loading={saving}
            disabled={!hasUnsavedChanges}
            style={{ marginBottom: 12 }}
          />

          <CustomButton
            title={syncing ? 'Atualizando...' : 'Atualizar dados do app'}
            variant="outline"
            onPress={refreshBlocks}
            loading={syncing}
            style={{ marginBottom: 10 }}
          />
          <CustomButton
            title="Limpar cache da rotina"
            variant="outline"
            onPress={handleClearRoutineCache}
            style={{ marginBottom: 10 }}
          />
          <CustomButton
            title="Apagar histórico da Tine"
            variant="outline"
            onPress={handleClearTineChat}
            style={{ marginBottom: 10 }}
          />
          <CustomButton title="Sair da conta" variant="outline" onPress={signOut} style={{ marginBottom: 10 }} />
          <CustomButton
            title="Excluir minha conta"
            variant="danger"
            onPress={() => setDeleteModalOpen(true)}
          />
        </ScrollView>

        <DeleteAccountModal
          visible={deleteModalOpen}
          onConfirmDelete={deleteAccount}
          onClose={() => setDeleteModalOpen(false)}
        />
      </AnimatedScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20, paddingBottom: 140 },
  title: { fontWeight: '800', marginBottom: 16 },
  card: { borderRadius: 16, padding: 18, alignItems: 'center', borderWidth: 1, marginBottom: 14 },
  avatarPhoto: { width: 82, height: 82, borderRadius: 41, borderWidth: 2 },
  avatarCircle: { width: 82, height: 82, borderRadius: 41, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  previewTag: { marginTop: 8, fontWeight: '700' },
  name: { fontWeight: '800', marginTop: 8 },
  email: { marginTop: 2 },
  photoActions: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  section: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 14 },
  sectionTitle: { fontWeight: '700', marginBottom: 12 },
  iconsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconChoice: { width: 46, height: 46, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  scaleRow: { flexDirection: 'row', gap: 8 },
  scaleBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  colorsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  colorChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5 },
  colorDot: { width: 14, height: 14, borderRadius: 7 },
  scheduleRow: { flexDirection: 'row', gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, textAlign: 'center' },
});