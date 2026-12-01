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
import { storageService } from '../services/storageService';
import { askTine } from '../services/tineAI';
import { COLORS } from '../theme/colors';
import { generateUUID } from '../utils/helpers';
import EmptyState from '../components/EmptyState';

const QUICK_PROMPTS = [
  'Onde minha rotina fugiu hoje?',
  'Como recalibrar meu plano de amanhã?',
  'Qual padrão de atraso você enxerga?',
];

export default function TineChatScreen() {
  const { user } = useAuth();
  const { blocks } = useRoutine();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  // Carrega o historico da Tine persistido no AsyncStorage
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

    const replyText = await askTine(clean, blocks, updated);
    const tineMsg = { id: generateUUID(), sender: 'tine', text: replyText };
    const finalList = [...updated, tineMsg];

    setMessages(finalList);
    setThinking(false);
    if (user?.id) {
      await storageService.saveTineHistory(user.id, finalList);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      {/* Chips de acoes rapidas */}
      <View style={styles.quickBar}>
        {QUICK_PROMPTS.map((prompt) => (
          <TouchableOpacity
            key={prompt}
            style={styles.quickChip}
            onPress={() => sendMessage(prompt)}
          >
            <Text style={styles.quickText}>{prompt}</Text>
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
              item.sender === 'user' ? styles.userBubble : styles.tineBubble,
            ]}
          >
            <Text style={styles.senderTag}>
              {item.sender === 'user' ? 'Você' : 'Tine • IA'}
            </Text>
            <Text style={styles.msgText}>{item.text}</Text>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="sparkles"
            title="Olá, eu sou a Tine"
            subtitle="Eu leio seus blocos planejados e o tempo real registrado para mostrar onde sua rotina foge do esperado. Toque em um atalho acima ou pergunte algo!"
          />
        }
      />

      {thinking ? (
        <View style={styles.thinkingRow}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.thinkingText}>Tine está analisando sua rotina...</Text>
        </View>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Pergunte sobre sua rotina..."
          placeholderTextColor={COLORS.textSecondary}
          value={input}
          onChangeText={setInput}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={() => sendMessage()}>
          <Ionicons name="send" size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  quickBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  quickChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  quickText: { color: COLORS.textPrimary, fontSize: 12 },
  chatList: { padding: 16, gap: 10, flexGrow: 1 },
  bubble: { maxWidth: '86%', padding: 12, borderRadius: 14 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: COLORS.primary },
  tineBubble: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  senderTag: { color: COLORS.textPrimary, fontSize: 10, fontWeight: '800', opacity: 0.75, marginBottom: 4 },
  msgText: { color: COLORS.textPrimary, fontSize: 14, lineHeight: 20 },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  thinkingText: { color: COLORS.textSecondary, fontSize: 12 },
  inputRow: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});