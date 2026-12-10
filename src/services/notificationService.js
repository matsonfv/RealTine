import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { getTodayISO, timeToMinutes } from '../utils/helpers';

// Exibe banner e som mesmo se o app estiver aberto
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('realtine-checkins', {
        name: 'Check-ins RealTine',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#FF6B00',
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (err) {
    console.warn('Permissão de notificação indisponível:', err.message);
    return false;
  }
}

// Reagenda todas as notificacoes do dia atual + lembrete noturno do Ritual de Fechamento
export async function syncRoutineNotifications({
  blocks = [],
  enabled = true,
  shutdownHour = '21:30',
}) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!enabled) return;

    const granted = await requestNotificationPermission();
    if (!granted) return;

    const now = new Date();
    const today = getTodayISO();
    const todayPlanned = blocks.filter(
      (b) => b.date === today && b.status === 'planned' && (Number(b.planned_minutes) || 0) > 0
    );

    for (const block of todayPlanned) {
      const startMins = timeToMinutes(block.planned_start);
      const startDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        Math.floor(startMins / 60),
        startMins % 60,
        0
      );

      // 1. Aviso 5 minutos antes do bloco comecar
      const preStartDate = new Date(startDate.getTime() - 5 * 60000);
      if (preStartDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Em 5 min: ${block.title}`,
            body: `Bloco previsto para ${block.planned_start} (${block.planned_minutes} min). Pronto para dar Play?`,
            sound: true,
          },
          trigger: {
            type: 'date',
            date: preStartDate,
            channelId: 'realtine-checkins',
          },
        });
      }

      // 2. Check-in suave 10 minutos apos o fim previsto
      const checkInDate = new Date(
        startDate.getTime() + (Number(block.planned_minutes) + 10) * 60000
      );
      if (checkInDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Check-in: ${block.title}`,
            body: 'Seu tempo previsto acabou há 10 min. Já concluiu ou precisou estender?',
            sound: true,
          },
          trigger: {
            type: 'date',
            date: checkInDate,
            channelId: 'realtine-checkins',
          },
        });
      }
    }

    // 3. Lembrete diario do Ritual de Fechamento
    const [hStr, mStr] = String(shutdownHour || '21:30').split(':');
    const hour = Math.min(23, Math.max(0, Number(hStr) || 21));
    const minute = Math.min(59, Math.max(0, Number(mStr) || 30));

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hora do fechamento do dia',
        body: 'Leva menos de 2 minutos fechar lacunas e ver sua precisão real de hoje.',
        sound: true,
      },
      trigger: {
        type: 'daily',
        hour,
        minute,
        channelId: 'realtine-checkins',
      },
    });
  } catch (err) {
    console.warn('Não foi possível agendar notificações locais:', err.message);
  }
}