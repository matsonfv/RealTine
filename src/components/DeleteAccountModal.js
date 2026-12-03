import React, { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import CustomButton from './CustomButton';

export default function DeleteAccountModal({ visible, onConfirmDelete, onClose }) {
  const { colors, fs } = useTheme();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    if (!password) {
      Alert.alert('Senha necessária', 'Digite sua senha atual para confirmar a exclusão.');
      return;
    }

    setLoading(true);
    const { error } = await onConfirmDelete(password);
    setLoading(false);

    if (error) {
      Alert.alert('Não foi possível excluir', error.message);
      return;
    }

    setPassword('');
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
          <View style={styles.header}>
            <Ionicons name="warning-outline" size={24} color={colors.danger} />
            <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(18) }]}>
              Excluir conta permanentemente
            </Text>
          </View>

          <Text style={[styles.desc, { color: colors.textSecondary, fontSize: fs(13) }]}>
            Todos os seus blocos, ciclos e dados salvos serão apagados sem possibilidade de recuperação. Digite sua senha para confirmar:
          </Text>

          <View style={[styles.passRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <TextInput
              style={[styles.input, { color: colors.textPrimary, fontSize: fs(15) }]}
              placeholder="Sua senha atual"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry={!showPass}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShowPass((p) => !p)} style={styles.eyeBtn}>
              <Ionicons
                name={showPass ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.actions}>
            <CustomButton
              title="Cancelar"
              variant="outline"
              onPress={() => {
                setPassword('');
                onClose();
              }}
              style={{ flex: 1 }}
            />
            <CustomButton
              title="Excluir conta"
              variant="danger"
              loading={loading}
              onPress={handleConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', padding: 20 },
  card: { borderRadius: 18, padding: 20, borderWidth: 1, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontWeight: '800', flex: 1 },
  desc: { lineHeight: 20 },
  passRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingRight: 10 },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  eyeBtn: { padding: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});