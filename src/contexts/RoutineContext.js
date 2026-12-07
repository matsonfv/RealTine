import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { useAuth } from './AuthContext';
import { addDaysISO, generateUUID, getTodayISO, sortBlocksByTime } from '../utils/helpers';
import { syncRoutineNotifications } from '../services/notificationService';
import { fetchGoogleCalendarEvents } from '../services/calendarService';

const RoutineContext = createContext({});

const DEFAULT_SCHEDULE = {
  dayStartHour: 6,
  dayEndHour: 23,
  dailyLimitMinutes: 480,
};

export function RoutineProvider({ children }) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [scheduleSettings, setScheduleSettings] = useState(DEFAULT_SCHEDULE);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [shutdownReminderHour, setShutdownReminderHour] = useState('21:30');
  const [gcalIcsUrl, setGcalIcsUrl] = useState('');
  const [shutdownDates, setShutdownDates] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const storageKey = user?.id ? `@realtine:blocks:${user.id}` : '@realtine:blocks:guest';
  const scheduleKey = user?.id ? `@realtine:schedule:${user.id}` : '@realtine:schedule:guest';
  const shutdownsKey = user?.id ? `@realtine:shutdowns:${user.id}` : '@realtine:shutdowns:guest';

  const persistLocalBlocks = useCallback(
    async (nextBlocks) => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(nextBlocks));
      } catch (e) {
        console.warn('Falha ao salvar cache local de rotina:', e);
      }
    },
    [storageKey]
  );

  const refreshBlocks = useCallback(async () => {
    if (!user?.id) {
      setBlocks([]);
      setShutdownDates([]);
      setInitialLoading(false);
      return;
    }

    setSyncing(true);
    let cachedBlocks = [];
    let cachedShutdowns = [];

    try {
      const [rawBlocks, rawSchedule, rawShutdowns] = await Promise.all([
        AsyncStorage.getItem(storageKey),
        AsyncStorage.getItem(scheduleKey),
        AsyncStorage.getItem(shutdownsKey),
      ]);

      if (rawBlocks) {
        cachedBlocks = sortBlocksByTime(JSON.parse(rawBlocks));
        setBlocks(cachedBlocks);
      }
      if (rawSchedule) {
        setScheduleSettings({ ...DEFAULT_SCHEDULE, ...JSON.parse(rawSchedule) });
      }
      if (rawShutdowns) {
        cachedShutdowns = JSON.parse(rawShutdowns);
        setShutdownDates(cachedShutdowns);
      }
    } catch (e) {
      console.warn('Falha ao ler cache local:', e);
    } finally {
      setInitialLoading(false);
    }

    if (isSupabaseConfigured && supabase) {
      const [blocksRes, profileRes] = await Promise.all([
        supabase
          .from('routine_blocks')
          .select('*')
          .eq('user_id', user.id)
          .order('date', { ascending: true })
          .order('planned_start', { ascending: true }),
        supabase
          .from('profiles')
          .select(
            'day_start_hour, day_end_hour, daily_limit_minutes, notifications_enabled, shutdown_reminder_hour, gcal_ics_url, shutdown_dates'
          )
          .eq('id', user.id)
          .single(),
      ]);

      if (!blocksRes.error && Array.isArray(blocksRes.data)) {
        const sorted = sortBlocksByTime(blocksRes.data);
        setBlocks(sorted);
        await persistLocalBlocks(sorted);
      } else if (blocksRes.error) {
        console.warn('Erro ao buscar blocos no Supabase:', blocksRes.error.message);
        if (!cachedBlocks.length) setBlocks([]);
      }

      if (!profileRes.error && profileRes.data) {
        const nextSchedule = {
          dayStartHour: profileRes.data.day_start_hour ?? DEFAULT_SCHEDULE.dayStartHour,
          dayEndHour: profileRes.data.day_end_hour ?? DEFAULT_SCHEDULE.dayEndHour,
          dailyLimitMinutes: profileRes.data.daily_limit_minutes ?? DEFAULT_SCHEDULE.dailyLimitMinutes,
        };
        setScheduleSettings(nextSchedule);
        await AsyncStorage.setItem(scheduleKey, JSON.stringify(nextSchedule));

        setNotificationsEnabled(profileRes.data.notifications_enabled ?? true);
        setShutdownReminderHour(profileRes.data.shutdown_reminder_hour || '21:30');
        setGcalIcsUrl(profileRes.data.gcal_ics_url || '');

        if (Array.isArray(profileRes.data.shutdown_dates)) {
          setShutdownDates(profileRes.data.shutdown_dates);
          await AsyncStorage.setItem(shutdownsKey, JSON.stringify(profileRes.data.shutdown_dates));
        }
      }
    }

    setSyncing(false);
  }, [user?.id, storageKey, scheduleKey, shutdownsKey, persistLocalBlocks]);

  useEffect(() => {
    setInitialLoading(true);
    setSelectedDate(getTodayISO());
    refreshBlocks();
  }, [refreshBlocks]);

  useEffect(() => {
    if (!user?.id) return;
    syncRoutineNotifications({
      blocks,
      enabled: notificationsEnabled,
      shutdownHour: shutdownReminderHour,
    });
  }, [user?.id, blocks, notificationsEnabled, shutdownReminderHour]);

  function shiftDate(daysDelta) {
    setSelectedDate((prev) => addDaysISO(prev, daysDelta));
  }

  async function updateScheduleSettings(nextValues) {
    const merged = { ...scheduleSettings, ...nextValues };
    setScheduleSettings(merged);
    await AsyncStorage.setItem(scheduleKey, JSON.stringify(merged));

    if (user?.id && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          day_start_hour: merged.dayStartHour,
          day_end_hour: merged.dayEndHour,
          daily_limit_minutes: merged.dailyLimitMinutes,
        })
        .eq('id', user.id);

      if (error) {
        console.warn('Erro ao salvar janela da rotina no Supabase:', error.message);
      }
    }
  }

  async function updateNotificationSettings(enabled, reminderHour) {
    setNotificationsEnabled(enabled);
    setShutdownReminderHour(reminderHour);

    if (user?.id && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          notifications_enabled: enabled,
          shutdown_reminder_hour: reminderHour,
        })
        .eq('id', user.id);

      if (error) {
        console.warn('Erro ao salvar preferências de notificação:', error.message);
      }
    }
  }

  async function importFromGoogleCalendar(icsUrl) {
    if (!user?.id) return 0;
    const cleanUrl = String(icsUrl || '').trim();
    setGcalIcsUrl(cleanUrl);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({ gcal_ics_url: cleanUrl })
        .eq('id', user.id);

      if (error) {
        console.warn('Erro ao salvar link do Google Calendar:', error.message);
      }
    }

    const events = await fetchGoogleCalendarEvents(cleanUrl, 7);
    let imported = 0;

    for (const ev of events) {
      const alreadyExists = blocks.some(
        (b) =>
          b.date === ev.date &&
          b.planned_start === ev.plannedStart &&
          String(b.title || '').toLowerCase() === ev.title.toLowerCase()
      );
      if (!alreadyExists) {
        await addBlock(ev);
        imported += 1;
      }
    }

    return imported;
  }

  async function completeShutdownRitual(dateISO = selectedDate) {
    if (!user?.id) return;
    const next = Array.from(new Set([...shutdownDates, dateISO]));
    setShutdownDates(next);
    await AsyncStorage.setItem(shutdownsKey, JSON.stringify(next));

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({ shutdown_dates: next })
        .eq('id', user.id);

      if (error) {
        console.warn('Erro ao salvar histórico do Ritual de Fechamento:', error.message);
      }
    }
  }

  async function addBlock({
    title,
    category,
    categoryColor,
    date = selectedDate,
    plannedStart = '09:00',
    plannedMinutes = 30,
    actualMinutes = 0,
    isUnplanned = false,
    executionMode = 'focused',
    energyLevel = null,
    moodTag = null,
    deviationReason = null,
    notes = '',
  }) {
    if (!user?.id) return null;

    const newBlock = {
      id: generateUUID(),
      user_id: user.id,
      title: title.trim(),
      category,
      category_color: categoryColor,
      date: date || getTodayISO(),
      planned_start: plannedStart,
      planned_minutes: isUnplanned ? 0 : Number(plannedMinutes) || 0,
      actual_minutes: Number(actualMinutes) || 0,
      status: Number(actualMinutes) > 0 ? 'completed' : 'planned',
      is_unplanned: Boolean(isUnplanned),
      execution_mode: executionMode === 'parallel' ? 'parallel' : 'focused',
      energy_level: energyLevel,
      mood_tag: moodTag || null,
      deviation_reason: deviationReason || null,
      notes: notes.trim(),
      timer_started_at: null,
      created_at: new Date().toISOString(),
    };

    const updated = sortBlocksByTime([newBlock, ...blocks]);
    setBlocks(updated);
    await persistLocalBlocks(updated);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('routine_blocks').insert(newBlock);
      if (error) {
        console.warn('Erro ao inserir bloco no Supabase:', error.message);
      }
    }

    return newBlock;
  }

  async function updateBlock(blockId, changes) {
    let updatedTarget = null;
    const updated = sortBlocksByTime(
      blocks.map((b) => {
        if (b.id !== blockId) return b;
        updatedTarget = { ...b, ...changes };
        return updatedTarget;
      })
    );

    setBlocks(updated);
    await persistLocalBlocks(updated);

    if (user?.id && isSupabaseConfigured && supabase && updatedTarget) {
      const { error } = await supabase
        .from('routine_blocks')
        .update(changes)
        .eq('id', blockId)
        .eq('user_id', user.id);

      if (error) {
        console.warn('Erro ao atualizar bloco no Supabase:', error.message);
      }
    }

    return updatedTarget;
  }

  async function deleteBlock(blockId) {
    const updated = blocks.filter((b) => b.id !== blockId);
    setBlocks(updated);
    await persistLocalBlocks(updated);

    if (user?.id && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('routine_blocks')
        .delete()
        .eq('id', blockId)
        .eq('user_id', user.id);

      if (error) {
        console.warn('Erro ao excluir bloco no Supabase:', error.message);
      }
    }
  }

  async function startTimer(blockId) {
    const nowIso = new Date().toISOString();
    const updated = blocks.map((b) =>
      b.id === blockId ? { ...b, status: 'running', timer_started_at: nowIso } : { ...b }
    );
    setBlocks(updated);
    await persistLocalBlocks(updated);

    if (user?.id && isSupabaseConfigured && supabase) {
      await supabase
        .from('routine_blocks')
        .update({ status: 'running', timer_started_at: nowIso })
        .eq('id', blockId)
        .eq('user_id', user.id);
    }
  }

  async function stopTimer(blockId) {
    const target = blocks.find((b) => b.id === blockId);
    if (!target) return null;

    let addedMinutes = 0;
    if (target.timer_started_at) {
      const elapsedMs = Date.now() - new Date(target.timer_started_at).getTime();
      addedMinutes = Math.max(1, Math.round(elapsedMs / 60000));
    }

    const nextActual = (Number(target.actual_minutes) || 0) + addedMinutes;
    const finishedBlock = {
      ...target,
      actual_minutes: nextActual,
      status: 'completed',
      timer_started_at: null,
    };

    const updated = blocks.map((b) => (b.id === blockId ? finishedBlock : b));
    setBlocks(updated);
    await persistLocalBlocks(updated);

    if (user?.id && isSupabaseConfigured && supabase) {
      await supabase
        .from('routine_blocks')
        .update({
          actual_minutes: nextActual,
          status: 'completed',
          timer_started_at: null,
        })
        .eq('id', blockId)
        .eq('user_id', user.id);
    }

    return { block: finishedBlock, addedMinutes };
  }

  async function migrateUnfinishedToTomorrow(fromDateISO = selectedDate) {
    const tomorrowISO = addDaysISO(fromDateISO, 1);
    const unfinished = blocks.filter(
      (b) => b.date === fromDateISO && b.status !== 'completed' && !b.is_unplanned
    );

    if (!unfinished.length) return 0;

    for (const item of unfinished) {
      await addBlock({
        title: item.title,
        category: item.category,
        categoryColor: item.category_color,
        date: tomorrowISO,
        plannedStart: item.planned_start,
        plannedMinutes: item.planned_minutes,
        actualMinutes: 0,
        isUnplanned: false,
        executionMode: item.execution_mode || 'focused',
        notes: item.notes ? `${item.notes} (reagendado)` : 'Reagendado do dia anterior',
      });
    }

    return unfinished.length;
  }

  async function applyRealisticTemplate(templateItems = [], targetDateISO = selectedDate) {
    let created = 0;
    for (const item of templateItems) {
      await addBlock({
        title: item.title,
        category: item.category,
        categoryColor: item.categoryColor,
        date: targetDateISO,
        plannedStart: item.plannedStart,
        plannedMinutes: item.plannedMinutes,
        actualMinutes: 0,
        isUnplanned: false,
        executionMode: 'focused',
        notes: 'Gerado pelo template de Dia Realista',
      });
      created += 1;
    }
    return created;
  }

  const selectedBlocks = useMemo(
    () => sortBlocksByTime(blocks.filter((b) => b.date === selectedDate)),
    [blocks, selectedDate]
  );

  const todayBlocks = useMemo(() => {
    const today = getTodayISO();
    return sortBlocksByTime(blocks.filter((b) => b.date === today));
  }, [blocks]);

  return (
    <RoutineContext.Provider
      value={{
        blocks,
        selectedBlocks,
        todayBlocks,
        selectedDate,
        setSelectedDate,
        shiftDate,
        scheduleSettings,
        updateScheduleSettings,
        notificationsEnabled,
        shutdownReminderHour,
        gcalIcsUrl,
        shutdownDates,
        updateNotificationSettings,
        importFromGoogleCalendar,
        completeShutdownRitual,
        initialLoading,
        syncing,
        refreshBlocks,
        addBlock,
        updateBlock,
        deleteBlock,
        startTimer,
        stopTimer,
        migrateUnfinishedToTomorrow,
        applyRealisticTemplate,
      }}
    >
      {children}
    </RoutineContext.Provider>
  );
}

export function useRoutine() {
  return useContext(RoutineContext);
}