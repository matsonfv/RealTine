import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import EmptyState from '../components/EmptyState';

const QUICK_PROMPTS = [
  'Onde minha rotina fugiu hoje?',
  'Crie um bloco de Estudo às 19:00 por 60 min',
  'Como recalibrar meu plano de amanhã?',
];

export default function TineChatScreen() {
  const { user } = useAuth();
  const { blocks, addBlock } = useRoutine();
  const { colors } = useTheme();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  useEffect(() => {
    if (user?.id) {
      storageService.loadTineHistory(user.id).then(setMessages);
    }
  }, [user?.id]);

  async function sendMessage(textToSend) {
    const clean = (textToSend ?? input).trim();
    if (!clean || thinking) return;

    const userMsg = { id: generateUUID(), sender: 'user', text: clean };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setThinking(true);

    const { reply, blocksToCreate } = await askTine(clean, blocks, updated);

    // Persiste automaticamente cada bloco criado pela Tine no RoutineContext (atualiza a Home na hora!)
    let createdCount = 0;
    if (blocksToCreate.length > 0) {
      for (const item of blocksToCreate) {
        const matchedCat =
          DEFAULT_CATEGORIES.find(
            (c) => c.name.toLowerCase() === String(item.category || '').toLowerCase()
          ) || DEFAULT_CATEGORIES[0];

        await addBlock({
          title: item.title || 'Nova Atividade',
          category: matchedCat.name,
          categoryColor: matchedCat.color,
          plannedStart: item.plannedStart || '09:00',
          plannedMinutes: Number(item.plannedMinutes) || 30,
          actualMinutes: Number(item.actualMinutes) || 0,
          isUnplanned: Boolean(item.isUnplanned),
          deviationReason: item.deviationReason || null,
          notes: item.notes || 'Criado via Tine IA',
        });
        createdCount += 1;
      }
    }

    const tineMsg = {
      id: generateUUID(),
      sender: 'tine',
      text: reply,
      createdCount,
    };
    const finalList = [...updated, tineMsg];

    setMessages(finalList);
    setThinking(false);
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
            <Text style={[styles.quickText, { color: colors.textPrimary }]}>{prompt}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.chatList}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.sender === 'user'
                ? { alignSelf: 'flex-end', backgroundColor: colors.primary }
                : { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.senderTag, { color: colors.textPrimary }]}>
              {item.sender === 'user' ? 'Você' : 'Tine • IA'}
            </Text>
            <Text style={[styles.msgText, { color: colors.textPrimary }]}>{item.text}</Text>

            {item.createdCount > 0 ? (
              <View style={[styles.syncBadge, { backgroundColor: `${colors.success}25`, borderColor: colors.success }]}>
                <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                <Text style={[styles.syncBadgeText, { color: colors.success }]}>
                  {item.createdCount === 1
                    ? '1 atividade sincronizada na aba Hoje'
                    : `${item.createdCount} atividades sincronizadas na aba Hoje`}
                </Text>
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="sparkles"
            title="Olá, eu sou a Tine"
            subtitle="Peça para eu analisar seus desvios ou criar blocos direto na sua rotina (ex: 'Adicione Academia às 18:00 por 50 min')."
          />
        }
      />

      {thinking ? (
        <View style={styles.thinkingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.thinkingText, { color: colors.textSecondary }]}>
            Tine está analisando e atualizando sua rotina...
          </Text>
        </View>
      ) : null}

      <View style={[styles.inputRow, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary }]}
          placeholder="Pergunte ou peça para criar um bloco..."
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
  quickText: { fontSize: 12 },
  chatList: { padding: 16, gap: 10, flexGrow: 1 },
  bubble: { maxWidth: '86%', padding: 12, borderRadius: 14 },
  senderTag: { fontSize: 10, fontWeight: '800', opacity: 0.75, marginBottom: 4 },
  msgText: { fontSize: 14, lineHeight: 20 },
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
  syncBadgeText: { fontSize: 11, fontWeight: '700' },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  thinkingText: { fontSize: 12 },
  inputRow: { flexDirection: 'row', padding: 12, gap: 10, borderTopWidth: 1 },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  sendBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});