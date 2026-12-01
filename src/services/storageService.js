import AsyncStorage from '@react-native-async-storage/async-storage';

// Chaves isoladas por userId garantem que usuarios diferentes no mesmo celular nao cruzem dados
const blocksKey = (userId) => `@realtine:blocks:${userId}`;
const tineKey = (userId) => `@realtine:tine_chat:${userId}`;

export const storageService = {
  async saveBlocks(userId, blocks) {
    if (!userId) return;
    try {
      await AsyncStorage.setItem(blocksKey(userId), JSON.stringify(blocks));
    } catch (error) {
      console.error('Erro ao salvar blocos no AsyncStorage:', error);
    }
  },

  async loadBlocks(userId) {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(blocksKey(userId));
      return raw ? JSON.parse(raw) : [];
    } catch (error) {
      console.error('Erro ao ler blocos no AsyncStorage:', error);
      return [];
    }
  },

  async saveTineHistory(userId, messages) {
    if (!userId) return;
    try {
      await AsyncStorage.setItem(tineKey(userId), JSON.stringify(messages));
    } catch (error) {
      console.error('Erro ao salvar historico da Tine:', error);
    }
  },

  async loadTineHistory(userId) {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(tineKey(userId));
      return raw ? JSON.parse(raw) : [];
    } catch (error) {
      console.error('Erro ao ler historico da Tine:', error);
      return [];
    }
  },

  async clearUserCache(userId) {
    if (!userId) return;
    await AsyncStorage.multiRemove([blocksKey(userId), tineKey(userId)]);
  },
};