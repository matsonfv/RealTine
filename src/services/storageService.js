import AsyncStorage from '@react-native-async-storage/async-storage';

const blocksKey = (userId) => `@realtine:blocks:${userId}`;
const tineKey = (userId) => `@realtine:tine_chat:${userId}`;
const cycleKey = (userId) => `@realtine:cycle:${userId}`;
const scheduleKey = (userId) => `@realtine:schedule:${userId}`;
const prefsKey = (userId) => `@realtine:prefs:${userId}`;
const shutdownsKey = (userId) => `@realtine:shutdowns:${userId}`;
const recurrencesKey = (userId) => `@realtine:recurrences:${userId}`;

export const storageService = {
  async saveBlocks(userId, blocks) {
    if (!userId) return;
    await AsyncStorage.setItem(blocksKey(userId), JSON.stringify(blocks));
  },

  async loadBlocks(userId) {
    if (!userId) return [];
    const raw = await AsyncStorage.getItem(blocksKey(userId));
    return raw ? JSON.parse(raw) : [];
  },

  async saveRecurrences(userId, recurrences) {
    if (!userId) return;
    await AsyncStorage.setItem(recurrencesKey(userId), JSON.stringify(recurrences));
  },

  async loadRecurrences(userId) {
    if (!userId) return [];
    const raw = await AsyncStorage.getItem(recurrencesKey(userId));
    return raw ? JSON.parse(raw) : [];
  },

  async saveAuditCycle(userId, cycle) {
    if (!userId) return;
    if (!cycle) {
      await AsyncStorage.removeItem(cycleKey(userId));
      return;
    }
    await AsyncStorage.setItem(cycleKey(userId), JSON.stringify(cycle));
  },

  async loadAuditCycle(userId) {
    if (!userId) return null;
    const raw = await AsyncStorage.getItem(cycleKey(userId));
    return raw ? JSON.parse(raw) : null;
  },

  async saveScheduleSettings(userId, settings) {
    if (!userId) return;
    await AsyncStorage.setItem(scheduleKey(userId), JSON.stringify(settings));
  },

  async loadScheduleSettings(userId) {
    if (!userId) return null;
    const raw = await AsyncStorage.getItem(scheduleKey(userId));
    return raw ? JSON.parse(raw) : null;
  },

  async saveTineHistory(userId, messages) {
    if (!userId) return;
    await AsyncStorage.setItem(tineKey(userId), JSON.stringify(messages));
  },

  async loadTineHistory(userId) {
    if (!userId) return [];
    const raw = await AsyncStorage.getItem(tineKey(userId));
    return raw ? JSON.parse(raw) : [];
  },

  // Limpa APENAS o cache sincronizavel da rotina (preserva historico local da Tine!)
  async clearRoutineCacheOnly(userId) {
    if (!userId) return;
    await AsyncStorage.multiRemove([
      blocksKey(userId),
      recurrencesKey(userId),
      cycleKey(userId),
      scheduleKey(userId),
      shutdownsKey(userId),
    ]);
  },

  // Limpeza explicita do historico da Tine
  async clearTineHistory(userId) {
    if (!userId) return;
    await AsyncStorage.removeItem(tineKey(userId));
  },

  // Usado somente ao excluir a conta definitivamente
  async clearAllUserData(userId) {
    if (!userId) return;
    await AsyncStorage.multiRemove([
      blocksKey(userId),
      tineKey(userId),
      recurrencesKey(userId),
      cycleKey(userId),
      scheduleKey(userId),
      prefsKey(userId),
      shutdownsKey(userId),
    ]);
  },
};