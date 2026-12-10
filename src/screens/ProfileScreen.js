import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { useTheme, THEME_PRESETS, AVATAR_ICONS, FONT_SCALE_OPTIONS } from '../contexts/ThemeContext';
import { useRoutine } from '../contexts/RoutineContext';
import CustomButton from '../components/CustomButton';
import AnimatedScreen from '../components/AnimatedScreen';

export default function ProfileScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const routine = useRoutine();
  const {
    accentColor,
    avatar,
    fontScale,
  } = theme;
  const {
    scheduleSettings,
    notificationsEnabled,
    shutdownReminderHour,
    gcalIcsUrl,
  } = routine;
  const draftKey = JSON.stringify([
    accentColor,
    avatar,
    fontScale,
    scheduleSettings.dayStartHour,
    scheduleSettings.dayEndHour,
    scheduleSettings.dailyLimitMinutes,
    notificationsEnabled,
    shutdownReminderHour,
    gcalIcsUrl,
  ]);

  return <ProfileScreenForm key={draftKey} auth={auth} theme={theme} routine={routine} />;
}

function ProfileScreenForm({ auth, theme, routine }) {
  const { user, signOut, deleteAccount } = auth;
  const { colors, accentColor, avatar, fontScale, fs, saveAllPreferences } = theme;
  const {
    scheduleSettings,
    notificationsEnabled,
    shutdownReminderHour,
    gcalIcsUrl,
    updateScheduleSettings,
    updateNotificationSettings,
    importFromGoogleCalendar,
  } = routine;

  const displayName = user?.user_metadata?.display_name || 'Usuário RealTine';
  const email = user?.email || 'sem-email@realtine.app';

  const [draftAccentColor, setDraftAccentColor] = useState(accentColor);
  const [draftAvatar, setDraftAvatar] = useState(avatar);
  const [draftFontScale, setDraftFontScale] = useState(fontScale);
  const [startHour, setStartHour] = useState(String(scheduleSettings.dayStartHour));
  const [endHour, setEndHour] = useState(String(scheduleSettings.dayEndHour));
  const [dailyLimit, setDailyLimit] = useState(String(scheduleSettings.dailyLimitMinutes));
  const [notifOn, setNotifOn] = useState(notificationsEnabled);
  const [notifHour, setNotifHour] = useState(shutdownReminderHour);
  const [icsInput, setIcsInput] = useState(gcalIcsUrl);
  const [importingCal, setImportingCal] = useState(false);

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const activeDraftAccent =
    THEME_PRESETS.find((theme) => theme.hex === draftAccentColor) || THEME_PRESETS[0];

  async function pickPhotoFromGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso às fotos para escolher sua imagem de perfil.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setDraftAvatar({ type: 'photo', value: result.assets[0].uri });
    }
  }

  async function handleSavePreferences() {
    const parsedStart = Math.max(0, Math.min(23, Number(startHour) || 6));
    const parsedEnd = Math.max(parsedStart + 1, Math.min(24, Number(endHour) || 23));
    const parsedLimit = Math.max(30, Math.min(960, Number(dailyLimit) || 480));

    await saveAllPreferences({
      nextColor: draftAccentColor,
      nextAvatar: draftAvatar,
      nextFontScale: draftFontScale,
    });
    await updateScheduleSettings({
      dayStartHour: parsedStart,
      dayEndHour: parsedEnd,
      dailyLimitMinutes: parsedLimit,
    });
    await updateNotificationSettings(notifOn, notifHour.trim() || '21:30');

    Alert.alert('Preferências salvas', 'Seu visual, janela do dia, alertas e avatar foram atualizados.');
  }

  async function handleImportCalendar() {
    if (!icsInput.trim()) {
      Alert.alert('Cole seu link iCal', 'Copie o endereço secreto .ics nas configurações do Google Calendar.');
      return;
    }

    setImportingCal(true);
    try {
      const count = await importFromGoogleCalendar(icsInput);
      Alert.alert(
        'Agenda sincronizada!',
        count > 0
          ? `${count} compromisso(s) importado(s) para os próximos 7 dias.`
          : 'Nenhum compromisso novo encontrado (tudo já estava sincronizado).'
      );
    } catch (err) {
      Alert.alert('Erro na importação', err.message);
    } finally {
      setImportingCal(false);
    }
  }

  async function handleConfirmDeleteAccount() {
    if (!confirmPassword) {
      Alert.alert('Senha obrigatória', 'Digite sua senha atual para confirmar a exclusão da conta.');
      return;
    }

    setDeleting(true);
    const { error } = await deleteAccount(confirmPassword);
    setDeleting(false);

    if (error) {
      Alert.alert('Não foi possível excluir', error.message);
      return;
    }

    setDeleteModalVisible(false);
    setConfirmPassword('');
    Alert.alert('Conta excluída', 'Sua conta e seus dados foram removidos.');
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AnimatedScreen>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(24) }]}>Perfil</Text>

          <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {draftAvatar.type === 'photo' ? (
              <Image
                source={{ uri: draftAvatar.value }}
                style={[styles.avatarLargeImg, { borderColor: activeDraftAccent.hex }]}
              />
            ) : (
              <View
                style={[
                  styles.avatarLargeBox,
                  { backgroundColor: colors.surfaceLight, borderColor: activeDraftAccent.hex },
                ]}
              >
                <Ionicons name={draftAvatar.value} size={34} color={activeDraftAccent.hex} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.textPrimary, fontSize: fs(18) }]}>{displayName}</Text>
              <Text style={[styles.email, { color: colors.textSecondary, fontSize: fs(13) }]}>{email}</Text>
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Avatar do perfil
            </Text>
            <View style={styles.avatarRow}>
              <TouchableOpacity
                onPress={pickPhotoFromGallery}
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: draftAvatar.type === 'photo' ? activeDraftAccent.hex : colors.border,
                  },
                ]}
              >
                <Ionicons name="camera-outline" size={20} color={activeDraftAccent.hex} />
                <Text style={{ color: colors.textPrimary, fontSize: fs(12), fontWeight: '700' }}>
                  Foto
                </Text>
              </TouchableOpacity>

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
                        borderColor: selected ? activeDraftAccent.hex : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={iconName}
                      size={20}
                      color={selected ? activeDraftAccent.hex : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Cor de destaque do app
            </Text>
            <View style={styles.themeGrid}>
              {THEME_PRESETS.map((theme) => {
                const active = theme.hex === draftAccentColor;
                return (
                  <TouchableOpacity
                    key={theme.hex}
                    onPress={() => setDraftAccentColor(theme.hex)}
                    style={[
                      styles.themeChip,
                      {
                        backgroundColor: colors.background,
                        borderColor: active ? theme.hex : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.swatch, { backgroundColor: theme.hex }]} />
                    <Text
                      style={{
                        color: active ? colors.textPrimary : colors.textSecondary,
                        fontWeight: active ? '700' : '500',
                        fontSize: fs(13),
                      }}
                    >
                      {theme.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Tamanho da fonte
            </Text>
            <View style={styles.fontRow}>
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = Math.abs(draftFontScale - opt.value) < 0.01;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setDraftFontScale(opt.value)}
                    style={[
                      styles.fontChip,
                      {
                        backgroundColor: active ? `${activeDraftAccent.hex}22` : colors.background,
                        borderColor: active ? activeDraftAccent.hex : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? activeDraftAccent.hex : colors.textPrimary,
                        fontWeight: '700',
                        fontSize: fs(13),
                      }}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Janela do dia e limite realista
            </Text>
            <View style={styles.scheduleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.smallLabel, { color: colors.textSecondary, fontSize: fs(11) }]}>
                  Início (h)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
                  ]}
                  keyboardType="numeric"
                  value={startHour}
                  onChangeText={setStartHour}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.smallLabel, { color: colors.textSecondary, fontSize: fs(11) }]}>
                  Fim (h)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
                  ]}
                  keyboardType="numeric"
                  value={endHour}
                  onChangeText={setEndHour}
                />
              </View>
              <View style={{ flex: 1.3 }}>
                <Text style={[styles.smallLabel, { color: colors.textSecondary, fontSize: fs(11) }]}>
                  Limite (min)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary, fontSize: fs(14) },
                  ]}
                  keyboardType="numeric"
                  value={dailyLimit}
                  onChangeText={setDailyLimit}
                />
              </View>
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Check-ins e lembretes locais
            </Text>
            <View style={styles.switchLine}>
              <Text style={{ color: colors.textSecondary, fontSize: fs(13), flex: 1, paddingRight: 10 }}>
                Avisar 5 min antes, 10 min após o fim e lembrar do fechamento
              </Text>
              <Switch
                value={notifOn}
                onValueChange={setNotifOn}
                trackColor={{ false: colors.border, true: activeDraftAccent.hex }}
              />
            </View>
            {notifOn ? (
              <View style={styles.reminderHourRow}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(13) }}>
                  Lembrete de fechamento:
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      width: 92,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                      fontSize: fs(14),
                    },
                  ]}
                  value={notifHour}
                  onChangeText={setNotifHour}
                  placeholder="21:30"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            ) : null}
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fs(15) }]}>
              Importar Google Calendar
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fs(12), marginBottom: 10, lineHeight: 18 }}>
              Cole o endereço iCal (.ics) da sua agenda para puxar compromissos fixos dos próximos 7 dias automaticamente.
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  textAlign: 'left',
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  fontSize: fs(13),
                  marginBottom: 10,
                },
              ]}
              placeholder="https://calendar.google.com/calendar/ical/..."
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              value={icsInput}
              onChangeText={setIcsInput}
            />
            <CustomButton
              title={importingCal ? 'Importando agenda...' : 'Sincronizar compromissos'}
              variant="outline"
              onPress={handleImportCalendar}
              loading={importingCal}
            />
          </View>

          <CustomButton title="Salvar alterações" onPress={handleSavePreferences} />

          <CustomButton title="Sair da conta" variant="outline" onPress={signOut} />

          <TouchableOpacity onPress={() => setDeleteModalVisible(true)} style={styles.deleteAccountBtn}>
            <Text style={[styles.deleteAccountText, { color: colors.danger, fontSize: fs(13) }]}>
              Excluir minha conta permanentemente
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </AnimatedScreen>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.danger, fontSize: fs(18) }]}>
              Confirmar exclusão da conta
            </Text>
            <Text style={[styles.modalDesc, { color: colors.textSecondary, fontSize: fs(13) }]}>
              Essa ação apaga permanentemente seu perfil e suas atividades. Digite sua senha para confirmar:
            </Text>

            <TextInput
              style={[
                styles.passwordInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  fontSize: fs(15),
                },
              ]}
              placeholder="Sua senha atual"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <CustomButton
              title={deleting ? 'Excluindo...' : 'Excluir permanentemente'}
              variant="danger"
              onPress={handleConfirmDeleteAccount}
              loading={deleting}
            />

            <TouchableOpacity
              onPress={() => {
                setDeleteModalVisible(false);
                setConfirmPassword('');
              }}
              style={styles.cancelBtn}
            >
              <Text style={{ color: colors.textSecondary, fontSize: fs(13), fontWeight: '600' }}>
                Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 20, gap: 16, paddingBottom: 130 },
  title: { fontWeight: '800' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  avatarLargeImg: { width: 64, height: 64, borderRadius: 32, borderWidth: 2 },
  avatarLargeBox: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  name: { fontWeight: '800' },
  email: { marginTop: 2 },
  section: { borderRadius: 16, padding: 16, borderWidth: 1 },
  sectionTitle: { fontWeight: '700', marginBottom: 12 },
  avatarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 42, borderRadius: 12, borderWidth: 1.5 },
  iconChoice: { width: 42, height: 42, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  themeChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  fontRow: { flexDirection: 'row', gap: 8 },
  fontChip: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  scheduleRow: { flexDirection: 'row', gap: 10 },
  smallLabel: { fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, textAlign: 'center', fontWeight: '700' },
  switchLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  reminderHourRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deleteAccountBtn: { marginTop: 6, alignItems: 'center', paddingVertical: 8 },
  deleteAccountText: { fontWeight: '700', textDecorationLine: 'underline' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 18, padding: 20, borderWidth: 1, gap: 12 },
  modalTitle: { fontWeight: '800' },
  modalDesc: { lineHeight: 19 },
  passwordInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  cancelBtn: { alignItems: 'center', paddingVertical: 6 },
});