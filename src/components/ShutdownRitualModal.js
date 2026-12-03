import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { calculateRealismIndex, formatMinutes } from '../utils/helpers';
import CustomButton from './CustomButton';

export default function ShutdownRitualModal({
  visible,
  dateISO,
  blocks = [],
  gaps = [],
  onFillGap,
  onMigrateUnfinished,
  onClose,
}) {
  const { colors, fs } = useTheme();
  const [step, setStep] = useState(1);
  const [migratedCount, setMigratedCount] = useState(null);

  const realism = calculateRealismIndex(blocks);
  const unfinished = blocks.filter((b) => b.status === 'planned' && (Number(b.actual_minutes) || 0) === 0);
  const totalReal = blocks.reduce((acc, b) => acc + (Number(b.actual_minutes) || 0), 0);

  function resetAndClose() {
    setStep(1);
    setMigratedCount(null);
    onClose();
  }

  async function handleMigrate() {
    const count = await onMigrateUnfinished();
    setMigratedCount(count);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.topBar}>
            <Text style={[styles.stepTag, { color: colors.primary, fontSize: fs(12) }]}>
              FECHAMENTO DO DIA • PASSO {step} DE 3
            </Text>
            <TouchableOpacity onPress={resetAndClose}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {step === 1 ? (
            <View style={styles.body}>
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(19) }]}>
                1. Horários sem anotação
              </Text>
              <Text style={[styles.desc, { color: colors.textSecondary, fontSize: fs(13) }]}>
                {gaps.length > 0
                  ? `Encontramos ${gaps.length} espaço(s) vazio(s) em ${dateISO}. Quer anotar o primeiro ou seguir?`
                  : 'Tudo preenchido! Nenhuma lacuna grande ficou aberta hoje.'}
              </Text>

              {gaps.length > 0 ? (
                <CustomButton
                  title={`Anotar lacuna (${gaps[0].start} – ${gaps[0].end})`}
                  variant="outline"
                  onPress={() => {
                    resetAndClose();
                    onFillGap(gaps[0]);
                  }}
                />
              ) : null}

              <CustomButton title="Próximo passo" onPress={() => setStep(2)} />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.body}>
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(19) }]}>
                2. Como foi sua precisão hoje
              </Text>
              <View style={[styles.scoreBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.scoreNum, { color: colors.success, fontSize: fs(38) }]}>{realism}%</Text>
                <Text style={[styles.desc, { color: colors.textSecondary, fontSize: fs(13), textAlign: 'center' }]}>
                  Tempo real anotado: {formatMinutes(totalReal)} em {blocks.length} atividade(s).
                </Text>
              </View>
              <CustomButton title="Ir pro fechamento" onPress={() => setStep(3)} />
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.body}>
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(19) }]}>
                3. Mover pendências pra amanhã
              </Text>
              <Text style={[styles.desc, { color: colors.textSecondary, fontSize: fs(13) }]}>
                {unfinished.length > 0
                  ? `Você tem ${unfinished.length} atividade(s) planejada(s) que não foram feitas. Quer passar todas pra amanhã em 1 toque?`
                  : 'Você não deixou nenhuma atividade pendente pra trás!'}
              </Text>

              {unfinished.length > 0 && migratedCount === null ? (
                <CustomButton
                  title={`Mover ${unfinished.length} atividade(s) pra amanhã`}
                  variant="outline"
                  onPress={handleMigrate}
                />
              ) : null}

              {migratedCount !== null ? (
                <Text style={{ color: colors.success, fontWeight: '700', fontSize: fs(13) }}>
                  Pronto! {migratedCount} atividade(s) enviada(s) para amanhã.
                </Text>
              ) : null}

              <CustomButton title="Encerrar o dia" onPress={resetAndClose} />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  card: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, borderWidth: 1, gap: 14 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepTag: { fontWeight: '800', letterSpacing: 0.4 },
  body: { gap: 14, paddingBottom: 12 },
  title: { fontWeight: '800' },
  desc: { lineHeight: 20 },
  scoreBox: { padding: 18, borderRadius: 14, borderWidth: 1, alignItems: 'center', gap: 6 },
  scoreNum: { fontWeight: '900' },
});