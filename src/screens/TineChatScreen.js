import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useRoutine } from '../contexts/RoutineContext';
import { useTheme } from '../contexts/ThemeContext';
import { DEFAULT_CATEGORIES } from '../data/defaultData';
import { storageService } from '../services/storageService';
import { askTine } from '../services/tineAI';
import { addDaysISO, generateUUID, getTodayISO, timeToMinutes } from '../utils/helpers';
import { getRecurrenceDates, getWeekRangeISO } from '../services/recurrenceService';
import TineAvatar from '../components/TineAvatar';
import CleanLoader from '../components/CleanLoader';

const QUICK_PROMPTS = [
  'Faça meu diagnóstico da semana',
  'Onde meu dia fugiu hoje?',
  'Adiciona Estudo às 19:00 por 1h',
  'Me ajuda a ajustar amanhã',
];

function isValidISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function hasTimeConflict(
  blocks,
  date,
  start,
  duration,
  executionMode,
  excludeId,
  excludeRecurrenceId
) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(start || ''))) return true;
  const startMinute = timeToMinutes(start);
  const endMinute = startMinute + Number(duration);
  if (!Number.isFinite(endMinute) || endMinute > 1440) return true;
  if (executionMode === 'parallel') return false;

  return blocks.some((block) => {
    if (
      block.id === excludeId ||
      block.recurrence_id === excludeRecurrenceId ||
      block.date !== date ||
      block.status === 'completed' ||
      block.execution_mode === 'parallel' ||
      (Number(block.planned_minutes) || 0) <= 0
    ) {
      return false;
    }

    const blockStart = timeToMinutes(block.planned_start);
    const blockEnd = blockStart + Number(block.planned_minutes);
    return startMinute < blockEnd && endMinute > blockStart;
  });
}

export default function TineChatScreen() {
  const { user } = useAuth();
  const {
    blocks,
    recurrences,
    selectedDate,
    scheduleSettings,
    addBlock,
    updateBlock,
    deleteBlock,
    addRecurrence,
    updateRecurrence,
    deleteRecurrence,
  } = useRoutine();
  const { colors, fs } = useTheme();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  // Estado do efeito de digitacao em tempo real na ultima mensagem da Tine
  const [typingMsgId, setTypingMsgId] = useState(null);
  const [typedText, setTypedText] = useState('');

  const listRef = useRef(null);
  const typingTimerRef = useRef(null);

  const scrollToBottom = (animated = true) => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated });
    }, 60);
  };

  // Carrega o historico e posiciona imediatamente na ultima mensagem
  useEffect(() => {
    if (user?.id) {
      storageService.loadTineHistory(user.id).then((loaded) => {
        setMessages(loaded);
        if (loaded.length > 0) {
          scrollToBottom(false);
        }
      });
    }
    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    };
  }, [user?.id]);

  // Efeito progressivo de escrita da Tine (como streaming)
  function startTypewriter(msgId, fullText) {
    if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    setTypingMsgId(msgId);
    setTypedText('');

    let cursor = 0;
    typingTimerRef.current = setInterval(() => {
      cursor += 3; // 3 caracteres por tick (~20ms) para leitura fluida e rapida
      if (cursor >= fullText.length) {
        setTypedText(fullText);
        setTypingMsgId(null);
        clearInterval(typingTimerRef.current);
        scrollToBottom(true);
      } else {
        setTypedText(fullText.slice(0, cursor));
        if (cursor % 18 === 0) {
          listRef.current?.scrollToEnd({ animated: false });
        }
      }
    }, 20);
  }

  async function sendMessage(textToSend) {
    const clean = (textToSend ?? input).trim();
    if (!clean || thinking) return;

    const userMsg = { id: generateUUID(), sender: 'user', text: clean };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setThinking(true);
    scrollToBottom(true);

    try {
      const {
        reply,
        blocksToCreate,
        blocksToUpdate,
        blocksToDelete,
        recurrencesToCreate,
        recurrencesToUpdate,
        recurrencesToDelete,
      } = await askTine(clean, blocks, updated, selectedDate, recurrences, scheduleSettings);

      const { start: weekStart, end: weekEnd } = getWeekRangeISO(selectedDate);
      const inSelectedWeek = (date) =>
        isValidISODate(date) && date >= weekStart && date <= weekEnd;
      const allowedBlocks = new Map(
        blocks
          .filter((block) => inSelectedWeek(block.date) && block.status === 'planned')
          .map((block) => [block.id, block])
      );
      const allowedRecurrences = new Set(
        recurrences.filter((rule) => rule.active !== false).map((rule) => rule.id)
      );
      const recurrenceById = new Map(recurrences.map((rule) => [rule.id, rule]));
      let createdCount = 0;
      let updatedCount = 0;
      let deletedCount = 0;
      let recurrenceCount = 0;
      let skippedCount = 0;
      const plannedBlocks = [...blocks];
      const overLimitDates = new Set();
      const dailyLimit = Number(scheduleSettings.dailyLimitMinutes) || 480;
      const recordDailyLoad = (date, duration, executionMode, excludeId, excludeRecurrenceId) => {
        if (executionMode === 'parallel') return;
        const alreadyPlanned = plannedBlocks
          .filter(
            (block) =>
              block.date === date &&
              block.id !== excludeId &&
              block.recurrence_id !== excludeRecurrenceId &&
              block.status !== 'completed' &&
              block.execution_mode !== 'parallel'
          )
          .reduce((total, block) => total + (Number(block.planned_minutes) || 0), 0);
        if (alreadyPlanned + Number(duration) > dailyLimit) overLimitDates.add(date);
      };

      for (const item of blocksToCreate) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          skippedCount += 1;
          continue;
        }
        const date = typeof item.date === 'string' ? item.date : selectedDate;
        if (!inSelectedWeek(date) || typeof item.title !== 'string' || !item.title.trim()) {
          skippedCount += 1;
          continue;
        }
        const plannedStart = item.plannedStart || '09:00';
        const plannedMinutes = Math.max(1, Number(item.plannedMinutes) || 30);
        const executionMode = item.executionMode === 'parallel' ? 'parallel' : 'focused';
        if (hasTimeConflict(plannedBlocks, date, plannedStart, plannedMinutes, executionMode)) {
          skippedCount += 1;
          continue;
        }
        recordDailyLoad(date, plannedMinutes, executionMode);
        const matchedCat =
          DEFAULT_CATEGORIES.find(
            (category) => category.name.toLowerCase() === String(item.category || '').toLowerCase()
          ) || DEFAULT_CATEGORIES[0];

        const created = await addBlock({
          title: item.title,
          category: matchedCat.name,
          categoryColor: matchedCat.color,
          date,
          plannedStart,
          plannedMinutes,
          actualMinutes: 0,
          isUnplanned: false,
          executionMode,
          notes: item.notes || 'Criado com a Tine',
        });
        if (created) {
          plannedBlocks.push(created);
          createdCount += 1;
        }
      }

      for (const edit of blocksToUpdate) {
        if (!edit || typeof edit !== 'object' || Array.isArray(edit)) {
          skippedCount += 1;
          continue;
        }
        const existing = allowedBlocks.get(edit?.id);
        if (!existing) {
          skippedCount += 1;
          continue;
        }
        const payload = {};
        if (typeof edit.title === 'string' && edit.title.trim()) payload.title = edit.title.trim();
        if (typeof edit.plannedStart === 'string') payload.planned_start = edit.plannedStart;
        if (edit.plannedMinutes !== undefined) {
          payload.planned_minutes = Math.max(1, Number(edit.plannedMinutes) || 1);
        }
        if (edit.date && inSelectedWeek(edit.date)) payload.date = edit.date;
        if (edit.date && !inSelectedWeek(edit.date)) {
          skippedCount += 1;
          continue;
        }
        if (typeof edit.notes === 'string') payload.notes = edit.notes;
        if (typeof edit.category === 'string') {
          const matchedCat = DEFAULT_CATEGORIES.find(
            (category) => category.name.toLowerCase() === edit.category.toLowerCase()
          );
          if (matchedCat) {
            payload.category = matchedCat.name;
            payload.category_color = matchedCat.color;
          }
        }

        if (Object.keys(payload).length) {
          const nextDate = payload.date || existing.date;
          const nextStart = payload.planned_start || existing.planned_start;
          const nextDuration = payload.planned_minutes || existing.planned_minutes;
          const nextExecutionMode =
            payload.execution_mode || existing.execution_mode || 'focused';
          if (
            !inSelectedWeek(nextDate) ||
            hasTimeConflict(
              plannedBlocks,
              nextDate,
              nextStart,
              nextDuration,
              nextExecutionMode,
              edit.id
            )
          ) {
            skippedCount += 1;
            continue;
          }
          if (await updateBlock(edit.id, payload)) {
            const index = plannedBlocks.findIndex((block) => block.id === edit.id);
            const updatedBlock = { ...existing, ...payload };
            if (index >= 0) plannedBlocks[index] = updatedBlock;
            recordDailyLoad(
              nextDate,
              nextDuration,
              nextExecutionMode,
              edit.id
            );
            updatedCount += 1;
          }
        }
      }

      for (const edit of recurrencesToUpdate) {
        if (!edit || typeof edit !== 'object' || Array.isArray(edit)) {
          skippedCount += 1;
          continue;
        }
        const existing = recurrenceById.get(edit?.id);
        if (!existing || !allowedRecurrences.has(edit.id)) {
          skippedCount += 1;
          continue;
        }
        const payload = {};
        if (typeof edit.title === 'string' && edit.title.trim()) payload.title = edit.title.trim();
        if (typeof edit.plannedStart === 'string') payload.planned_start = edit.plannedStart;
        if (edit.plannedMinutes !== undefined) {
          payload.planned_minutes = Math.max(1, Number(edit.plannedMinutes) || 1);
        }
        if (Array.isArray(edit.weekdays)) {
          payload.weekdays = [...new Set(edit.weekdays.map(Number).filter((day) => day >= 0 && day <= 6))];
        }
        if (typeof edit.startsOn === 'string') payload.starts_on = edit.startsOn;
        if (edit.endsOn === null || typeof edit.endsOn === 'string') payload.ends_on = edit.endsOn;
        if (typeof edit.notes === 'string') payload.notes = edit.notes;
        if (typeof edit.category === 'string') {
          const matchedCat = DEFAULT_CATEGORIES.find(
            (category) => category.name.toLowerCase() === edit.category.toLowerCase()
          );
          if (matchedCat) {
            payload.category = matchedCat.name;
            payload.category_color = matchedCat.color;
          }
        }
        const nextWeekdays = payload.weekdays || existing.weekdays;
        const nextStartsOn = payload.starts_on || existing.starts_on;
        const nextEndsOn = payload.ends_on === undefined ? existing.ends_on : payload.ends_on;
        const nextStart = payload.planned_start || existing.planned_start;
        const nextDuration = payload.planned_minutes || existing.planned_minutes;
        if (
          !nextWeekdays.length ||
          !isValidISODate(nextStartsOn) ||
          (nextEndsOn && (!isValidISODate(nextEndsOn) || nextEndsOn < nextStartsOn))
        ) {
          skippedCount += 1;
          continue;
        }
        const projectedRule = {
          weekdays: nextWeekdays,
          starts_on: nextStartsOn < getTodayISO() ? getTodayISO() : nextStartsOn,
          ends_on: nextEndsOn,
        };
        const conflicts = getRecurrenceDates(
          projectedRule,
          projectedRule.starts_on,
          addDaysISO(projectedRule.starts_on, 365)
        ).some((date) =>
          hasTimeConflict(
            plannedBlocks,
            date,
            nextStart,
            nextDuration,
            existing.execution_mode,
            undefined,
            edit.id
          )
        );
        if (conflicts) {
          skippedCount += 1;
          continue;
        }
        if (Object.keys(payload).length) {
          const updateResult = await updateRecurrence(edit.id, payload);
          if (updateResult) {
            for (let index = plannedBlocks.length - 1; index >= 0; index -= 1) {
              if (plannedBlocks[index].recurrence_id === edit.id) plannedBlocks.splice(index, 1);
            }
            for (const occurrence of updateResult.blocks) {
              recordDailyLoad(
                occurrence.date,
                occurrence.planned_minutes,
                occurrence.execution_mode,
                undefined,
                edit.id
              );
              plannedBlocks.push(occurrence);
            }
            recurrenceCount += 1;
          }
        }
      }

      for (const item of recurrencesToCreate) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          skippedCount += 1;
          continue;
        }
        const matchedCat =
          DEFAULT_CATEGORIES.find(
            (category) => category.name.toLowerCase() === String(item.category || '').toLowerCase()
          ) || DEFAULT_CATEGORIES[0];
        const weekdays = [
          ...new Set(
            (Array.isArray(item.weekdays) ? item.weekdays : [])
              .map(Number)
              .filter((day) => day >= 0 && day <= 6)
          ),
        ];
        const startsOn = typeof item.startsOn === 'string' ? item.startsOn : selectedDate;
        const endsOn = typeof item.endsOn === 'string' ? item.endsOn : null;
        const plannedStart = item.plannedStart || '09:00';
        const plannedMinutes = Math.max(1, Number(item.plannedMinutes) || 30);
        const executionMode = item.executionMode === 'parallel' ? 'parallel' : 'focused';
        if (
          !item.title?.trim() ||
          !weekdays.length ||
          !isValidISODate(startsOn) ||
          startsOn > addDaysISO(weekEnd, 365) ||
          (endsOn && (!isValidISODate(endsOn) || endsOn < startsOn))
        ) {
          skippedCount += 1;
          continue;
        }
        const recurrenceRule = {
          weekdays,
          starts_on: startsOn < getTodayISO() ? getTodayISO() : startsOn,
          ends_on: endsOn,
        };
        const occurrenceDates = getRecurrenceDates(
          recurrenceRule,
          recurrenceRule.starts_on,
          addDaysISO(recurrenceRule.starts_on, 365)
        );
        const hasRecurringConflict = occurrenceDates.some((date) =>
          hasTimeConflict(plannedBlocks, date, plannedStart, plannedMinutes, executionMode)
        );
        if (hasRecurringConflict) {
          skippedCount += 1;
          continue;
        }
        for (const date of occurrenceDates) {
          recordDailyLoad(date, plannedMinutes, executionMode);
        }

        const created = await addRecurrence({
          title: item.title,
          category: matchedCat.name,
          categoryColor: matchedCat.color,
          weekdays,
          startsOn,
          endsOn,
          plannedStart,
          plannedMinutes,
          executionMode,
          notes: item.notes || 'Criado com a Tine',
        });
        if (created) {
          plannedBlocks.push(...created.blocks);
          recurrenceCount += 1;
        }
      }

      const validBlockDeletes = [...new Set(blocksToDelete)].filter((id) => allowedBlocks.has(id));
      const validRecurrenceDeletes = [...new Set(recurrencesToDelete)].filter((id) =>
        allowedRecurrences.has(id)
      );
      skippedCount +=
        blocksToDelete.length +
        recurrencesToDelete.length -
        validBlockDeletes.length -
        validRecurrenceDeletes.length;
      let confirmedDeletes = true;
      const deleteTotal = validBlockDeletes.length + validRecurrenceDeletes.length;
      if (deleteTotal) {
        confirmedDeletes = await new Promise((resolve) => {
          Alert.alert(
            'Confirmar exclusão',
            `A Tine quer excluir ${validBlockDeletes.length} atividade(s) e cancelar ${validRecurrenceDeletes.length} série(s).`,
            [
              { text: 'Manter', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Excluir', style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) }
          );
        });
      }

      if (confirmedDeletes) {
        for (const id of validBlockDeletes) {
          await deleteBlock(id);
          const index = plannedBlocks.findIndex((block) => block.id === id);
          if (index >= 0) plannedBlocks.splice(index, 1);
          deletedCount += 1;
        }
        for (const id of validRecurrenceDeletes) {
          if (await deleteRecurrence(id)) {
            for (let index = plannedBlocks.length - 1; index >= 0; index -= 1) {
              if (plannedBlocks[index].recurrence_id === id) plannedBlocks.splice(index, 1);
            }
            recurrenceCount += 1;
          }
        }
      } else {
        skippedCount += deleteTotal;
      }

      const actionParts = [];
      if (createdCount) actionParts.push(`${createdCount} criada(s)`);
      if (updatedCount) actionParts.push(`${updatedCount} editada(s)`);
      if (deletedCount) actionParts.push(`${deletedCount} removida(s)`);
      if (recurrenceCount) actionParts.push(`${recurrenceCount} recorrência(s)`);
      if (skippedCount) actionParts.push(`${skippedCount} ação(ões) não aplicada(s)`);

      const limitNotice = overLimitDates.size
        ? `Atenção: o plano ultrapassa o limite diário de ${dailyLimit} min em ${[...overLimitDates]
            .sort()
            .join(', ')}.`
        : '';
      const skippedNotice = skippedCount
        ? `Não apliquei ${skippedCount} ação(ões) por conflito de horário, dados inválidos ou falta de confirmação.`
        : '';
      const finalReply = [reply, skippedNotice, limitNotice].filter(Boolean).join('\n\n');
      const tineMsgId = generateUUID();
      const tineMsg = {
        id: tineMsgId,
        sender: 'tine',
        text: finalReply,
        actionSummary: actionParts.join(' • '),
      };
      const finalList = [...updated, tineMsg];

      setMessages(finalList);
      scrollToBottom(true);
      startTypewriter(tineMsgId, finalReply);
      if (user?.id) {
        try {
          await storageService.saveTineHistory(user.id, finalList);
        } catch (error) {
          console.warn('Não foi possível salvar o histórico da Tine:', error);
        }
      }
    } catch (error) {
      console.error('Falha ao aplicar ações da Tine:', error);
      const failureMsg = {
        id: generateUUID(),
        sender: 'tine',
        text: 'Não consegui concluir essa alteração. Verifique a conexão e tente novamente.',
      };
      const finalList = [...updated, failureMsg];
      setMessages(finalList);
      if (user?.id) {
        try {
          await storageService.saveTineHistory(user.id, finalList);
        } catch (saveError) {
          console.warn('Não foi possível salvar o histórico da Tine:', saveError);
        }
      }
    } finally {
      setThinking(false);
    }
  }

  async function confirmClearChat() {
    if (!messages.length || thinking) return;
    Alert.alert('Apagar conversa?', 'Isso remove apenas o histórico do chat, não as atividades da rotina.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            if (user?.id) await storageService.clearTineHistory(user.id);
            setMessages([]);
            if (typingTimerRef.current) clearInterval(typingTimerRef.current);
            setTypingMsgId(null);
            setTypedText('');
          } catch (error) {
            Alert.alert('Não foi possível apagar', 'O histórico continua salvo. Tente novamente.');
            console.error('Falha ao apagar histórico da Tine:', error);
          }
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <View style={[styles.chatToolbar, { borderBottomColor: colors.border }]}>
        <Text style={{ color: colors.textPrimary, fontSize: fs(15), fontWeight: '700' }}>
          Tine 2.0
        </Text>
        <TouchableOpacity
          accessibilityLabel="Apagar conversa"
          disabled={!messages.length || thinking}
          onPress={confirmClearChat}
          style={{ opacity: messages.length && !thinking ? 1 : 0.45 }}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
        </TouchableOpacity>
      </View>
      <View style={[styles.quickBar, { borderBottomColor: colors.border }]}>
        {QUICK_PROMPTS.map((prompt) => (
          <TouchableOpacity
            key={prompt}
            style={[styles.quickChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => sendMessage(prompt)}
          >
            <Text style={[styles.quickText, { color: colors.textPrimary, fontSize: fs(12) }]}>
              {prompt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.chatList}
        onContentSizeChange={() => {
          if (messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
        }}
        renderItem={({ item }) => {
          const isUser = item.sender === 'user';
          const isTypingNow = item.id === typingMsgId;
          const visibleText = isTypingNow ? `${typedText}▍` : item.text;

          return (
            <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowTine]}>
              {!isUser ? (
                <View style={styles.miniAvatar}>
                  <TineAvatar size={24} />
                </View>
              ) : null}

              <View
                style={[
                  styles.bubble,
                  isUser
                    ? { backgroundColor: colors.primary }
                    : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.msgText, { color: colors.textPrimary, fontSize: fs(14) }]}>
                  {visibleText}
                </Text>

                {!isTypingNow && item.actionSummary ? (
                  <View
                    style={[
                      styles.syncBadge,
                      { backgroundColor: `${colors.success}22`, borderColor: colors.success },
                    ]}
                  >
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                    <Text style={[styles.syncBadgeText, { color: colors.success, fontSize: fs(11) }]}>
                      Rotina atualizada: {item.actionSummary}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.welcomeBox}>
            <TineAvatar size={56} />
            <Text style={[styles.welcomeTitle, { color: colors.textPrimary, fontSize: fs(18) }]}>
              Oi! Eu sou a Tine
            </Text>
            <Text style={[styles.welcomeSub, { color: colors.textSecondary, fontSize: fs(14) }]}>
              Posso te mostrar onde seu dia fugiu do plano ou já criar atividades direto na sua rotina. Só mandar!
            </Text>
          </View>
        }
      />

      {thinking ? <CleanLoader label="Tine tá pensando..." mode="inline" size={26} /> : null}

      <View style={[styles.inputRow, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, fontSize: fs(14) }]}
          placeholder="Manda uma mensagem pra Tine..."
          placeholderTextColor={colors.textSecondary}
          value={input}
          onChangeText={setInput}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: colors.primary }]}
          onPress={() => sendMessage()}
        >
          <Ionicons name="send" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  chatToolbar: {
    minHeight: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  quickBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderBottomWidth: 1 },
  quickChip: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  quickText: { fontWeight: '500' },
  chatList: { padding: 16, gap: 10, flexGrow: 1 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowTine: { justifyContent: 'flex-start' },
  miniAvatar: { marginBottom: 2 },
  bubble: { maxWidth: '82%', padding: 12, borderRadius: 14 },
  msgText: { lineHeight: 21 },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  syncBadgeText: { fontWeight: '700' },
  welcomeBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
    gap: 10,
  },
  welcomeTitle: { fontWeight: '800' },
  welcomeSub: { textAlign: 'center', lineHeight: 20 },
  inputRow: { flexDirection: 'row', padding: 12, gap: 10, borderTopWidth: 1 },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  sendBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});