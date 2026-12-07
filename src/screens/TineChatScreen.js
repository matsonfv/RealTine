import React, { useEffect, useRef, useState } from 'react';
import {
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
import { generateUUID } from '../utils/helpers';
import TineAvatar from '../components/TineAvatar';
import CleanLoader from '../components/CleanLoader';

const QUICK_PROMPTS = [
  'Faça meu diagnóstico da semana',
  'Onde meu dia fugiu hoje?',
  'Adiciona Estudo às 19:00 por 1h',
  'Me ajuda a ajustar amanhã',
];

export default function TineChatScreen() {
  const { user } = useAuth();
  const { blocks, selectedDate, addBlock, updateBlock, deleteBlock } = useRoutine();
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

    const { reply, blocksToCreate, blocksToUpdate, blocksToDelete } = await askTine(
      clean,
      blocks,
      updated,
      selectedDate
    );

    let createdCount = 0;
    let updatedCount = 0;
    let deletedCount = 0;

    // 1. Criar novos blocos
    for (const item of blocksToCreate) {
      const matchedCat =
        DEFAULT_CATEGORIES.find(
          (c) => c.name.toLowerCase() === String(item.category || '').toLowerCase()
        ) || DEFAULT_CATEGORIES[0];

      await addBlock({
        title: item.title || 'Nova Atividade',
        category: matchedCat.name,
        categoryColor: matchedCat.color,
        date: item.date || selectedDate,
        plannedStart: item.plannedStart || '09:00',
        plannedMinutes: Number(item.plannedMinutes) || 30,
        actualMinutes: Number(item.actualMinutes) || 0,
        isUnplanned: Boolean(item.isUnplanned),
        executionMode: item.executionMode === 'parallel' ? 'parallel' : 'focused',
        deviationReason: item.deviationReason || null,
        notes: item.notes || 'Criado com a Tine',
      });
      createdCount += 1;
    }

    // 2. Editar / reagendar blocos existentes
    for (const edit of blocksToUpdate) {
      if (!edit?.id) continue;
      const payload = {};
      if (edit.title) payload.title = edit.title;
      if (edit.plannedStart) payload.planned_start = edit.plannedStart;
      if (edit.plannedMinutes !== undefined) payload.planned_minutes = Number(edit.plannedMinutes);
      if (edit.actualMinutes !== undefined) payload.actual_minutes = Number(edit.actualMinutes);
      if (edit.date) payload.date = edit.date;

      if (Object.keys(payload).length > 0) {
        await updateBlock(edit.id, payload);
        updatedCount += 1;
      }
    }

    // 3. Excluir blocos solicitados
    for (const delId of blocksToDelete) {
      if (delId) {
        await deleteBlock(delId);
        deletedCount += 1;
      }
    }

    const actionParts = [];
    if (createdCount) actionParts.push(`${createdCount} criado(s)`);
    if (updatedCount) actionParts.push(`${updatedCount} reagendado(s)`);
    if (deletedCount) actionParts.push(`${deletedCount} removido(s)`);

    const tineMsgId = generateUUID();
    const tineMsg = {
      id: tineMsgId,
      sender: 'tine',
      text: reply,
      actionSummary: actionParts.join(' • '),
    };
    const finalList = [...updated, tineMsg];

    setMessages(finalList);
    setThinking(false);
    scrollToBottom(true);
    startTypewriter(tineMsgId, reply);

    if (user?.id) {
      await storageService.saveTineHistory(user.id, finalList);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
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