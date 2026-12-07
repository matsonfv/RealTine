import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import {
  calculateRealismIndex,
  formatFriendlyDate,
  formatMinutes,
  getFocusedTotals,
} from '../utils/helpers';
import CustomButton from './CustomButton';

export default function ShutdownRitualModal({
  visible,
  dateISO,
  blocks = [],
  gaps = [],
  onFillGap,
  onMigrateUnfinished,
  onFinishRitual,
  onClose,
}) {
  const { colors, fs } = useTheme();
  const [step, setStep] = useState(1);
  const [migrating, setMigrating] = useState(false);

  const totals = useMemo(() => getFocusedTotals(blocks), [blocks]);
  const realism = useMemo(() => calculateRealismIndex(blocks), [blocks]);

  const unfinishedBlocks = useMemo(
    () => blocks.filter((b) => b.status !== 'completed' && !b.is_unplanned),
    [blocks]
  );

  function resetAndClose() {
    setStep(1);
    onClose();
  }

  async function handleMigrate() {
    setMigrating(true);
    const count = await onMigrateUnfinished();
    setMigrating(false);
    Alert.alert(
      'Fechamento concluído',
      count > 0
        ? `${count} atividade(s) pendente(s) movida(s) para o dia seguinte.`
        : 'Nenhuma atividade pendente para mover.'
    );
    onFinishRitual?.();
    resetAndClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="moon-outline" size={20} color={colors.primary} />
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fs(17) }]}>
                Fechamento • {formatFriendlyDate(dateISO)}
              </Text>
            </View>
            <TouchableOpacity onPress={resetAndClose}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.stepLabel, { color: colors.primary, fontSize: fs(12) }]}>
            Passo {step} de 3
          </Text>

          {step === 1 ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.bodyText, { color: colors.textSecondary, fontSize: fs(13) }]}>
                Veja como foi o dia sem julgamento: o objetivo é calibrar sua percepção de tempo.
              </Text>

              <View style={[styles.statBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12) }}>Tempo focado previsto</Text>
                <Text style={{ color: colors.planned, fontWeight: '800', fontSize: fs(16) }}>
                  {formatMinutes(totals.planned)}
                </Text>
              </View>

              <View style={[styles.statBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12) }}>Tempo focado realizado</Text>
                <Text style={{ color: colors.primary, fontWeight: '800', fontSize: fs(16) }}>
                  {formatMinutes(totals.actual)}
                </Text>
              </View>

              <View style={[styles.statBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={{ color: colors.textSecondary, fontSize: fs(12) }}>Índice de realismo do dia</Text>
                <Text style={{ color: colors.success, fontWeight: '800', fontSize: fs(16) }}>
                  {realism}%
                </Text>
              </View>

              <CustomButton title="Próximo: lacunas do dia" onPress={() => setStep(2)} />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.bodyText, { color: colors.textSecondary, fontSize: fs(13) }]}>
                Sobrou algum espaço em branco no seu dia que vale registrar?
              </Text>

              {gaps.length === 0 ? (
                <View style={[styles.emptyGap, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: fs(13), textAlign: 'center' }}>
                    Nenhuma lacuna em aberto detectada nessa janela.
                  </Text>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 190 }} contentContainerStyle={{ gap: 8 }}>
                  {gaps.map((gap) => (
                    <TouchableOpacity
                      key={gap.id}
                      onPress={() => {
                        resetAndClose();
                        onFillGap(gap);
                      }}
                      style={[styles.gapRow, { backgroundColor: colors.background, borderColor: colors.border }]}
                    >
                      <View>
                        <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fs(13) }}>
                          {gap.start} às {gap.end} ({formatMinutes(gap.durationMinutes)})
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: fs(11) }}>
                          Toque para registrar o que aconteceu aqui
                        </Text>
                      </View>
                      <Ionicons name="add-circle-outline" size={20} color={colors.warning} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <CustomButton title="Voltar" variant="outline" onPress={() => setStep(1)} style={{ flex: 1 }} />
                <CustomButton title="Próximo" onPress={() => setStep(3)} style={{ flex: 1 }} />
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.bodyText, { color: colors.textSecondary, fontSize: fs(13) }]}>
                Você tem{' '}
                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                  {unfinishedBlocks.length} atividade(s)
                </Text>{' '}
                não concluída(s) neste dia. Deseja mover para o dia seguinte?
              </Text>

              {unfinishedBlocks.length > 0 ? (
                <CustomButton
                  title={migrating ? 'Movendo...' : 'Mover pendentes para o próximo dia'}
                  onPress={handleMigrate}
                  loading={migrating}
                />
              ) : null}

              <CustomButton
                title="Encerrar o dia"
                variant={unfinishedBlocks.length > 0 ? 'outline' : 'primary'}
                onPress={() => {
                  onFinishRitual?.();
                  resetAndClose();
                }}
              />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  card: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, borderWidth: 1, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '800' },
  stepLabel: { fontWeight: '700' },
  bodyText: { lineHeight: 20 },
  statBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyGap: { padding: 16, borderRadius: 12, borderWidth: 1 },
  gapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
});