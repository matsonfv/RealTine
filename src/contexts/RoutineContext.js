import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { useAuth } from './AuthContext';
import { addDaysISO, generateUUID, getTodayISO, sortBlocksByTime } from '../utils/helpers';
import { syncRoutineNotifications } from '../services/notificationService';
import { fetchGoogleCalendarEvents } from '../services/calendarService';
import { buildRecurringBlock, getRecurrenceDates } from '../services/recurrenceService';
import { getTimerCompletion, hasReachedPlannedDuration } from '../services/activityTimer';

const RoutineContext = createContext({});

const DEFAULT_SCHEDULE = {
  dayStartHour: 6,
  dayEndHour: 23,
  dailyLimitMinutes: 480,
};

export function RoutineProvider({ children }) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState([]);
  const [recurrences, setRecurrences] = useState([]);
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [scheduleSettings, setScheduleSettings] = useState(DEFAULT_SCHEDULE);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [shutdownReminderHour, setShutdownReminderHour] = useState('21:30');
  const [gcalIcsUrl, setGcalIcsUrl] = useState('');
  const [shutdownDates, setShutdownDates] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const previousUserId = useRef(user?.id);
  const autoStoppingBlockIds = useRef(new Set());
  const blocksRef = useRef(blocks);
  const recurrencesRef = useRef(recurrences);
  const replaceBlocks = useCallback((nextBlocks) => {
    blocksRef.current = nextBlocks;
    setBlocks(nextBlocks);
  }, []);
  const replaceRecurrences = useCallback((nextRecurrences) => {
    recurrencesRef.current = nextRecurrences;
    setRecurrences(nextRecurrences);
  }, []);

  const storageKey = user?.id ? `@realtine:blocks:${user.id}` : '@realtine:blocks:guest';
  const scheduleKey = user?.id ? `@realtine:schedule:${user.id}` : '@realtine:schedule:guest';
  const shutdownsKey = user?.id ? `@realtine:shutdowns:${user.id}` : '@realtine:shutdowns:guest';
  const recurrencesKey = user?.id
    ? `@realtine:recurrences:${user.id}`
    : '@realtine:recurrences:guest';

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

  const persistLocalRecurrences = useCallback(
    async (nextRecurrences) => {
      try {
        await AsyncStorage.setItem(recurrencesKey, JSON.stringify(nextRecurrences));
      } catch (error) {
        console.warn('Falha ao salvar cache local das recorrências:', error);
      }
    },
    [recurrencesKey]
  );

  const refreshBlocks = useCallback(async () => {
    if (previousUserId.current !== user?.id) {
      previousUserId.current = user?.id;
      setInitialLoading(true);
      setSelectedDate(getTodayISO());
    }

    if (!user?.id) {
      replaceBlocks([]);
      replaceRecurrences([]);
      setShutdownDates([]);
      setInitialLoading(false);
      setSyncing(false);
      setSyncError(null);
      return;
    }

    setSyncing(true);
    setSyncError(null);
    let cachedBlocks = [];
    let cachedShutdowns = [];
    let cachedRecurrences = [];

    try {
      try {
        const [rawBlocks, rawSchedule, rawShutdowns, rawRecurrences] = await Promise.all([
          AsyncStorage.getItem(storageKey),
          AsyncStorage.getItem(scheduleKey),
          AsyncStorage.getItem(shutdownsKey),
          AsyncStorage.getItem(recurrencesKey),
        ]);

        if (rawBlocks) {
          cachedBlocks = sortBlocksByTime(JSON.parse(rawBlocks));
          replaceBlocks(cachedBlocks);
        }
        if (rawSchedule) {
          setScheduleSettings({ ...DEFAULT_SCHEDULE, ...JSON.parse(rawSchedule) });
        }
        if (rawShutdowns) {
          cachedShutdowns = JSON.parse(rawShutdowns);
          setShutdownDates(cachedShutdowns);
        }
        if (rawRecurrences) {
          cachedRecurrences = JSON.parse(rawRecurrences);
          replaceRecurrences(cachedRecurrences);
        }
      } catch (error) {
        console.warn('Falha ao ler cache local:', error);
        setSyncError('Não foi possível ler o cache local da rotina.');
      }

      if (isSupabaseConfigured && supabase) {
        const [blocksRes, profileRes, recurrencesRes] = await Promise.all([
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
          supabase
            .from('routine_recurrences')
            .select('*')
            .eq('user_id', user.id)
            .eq('active', true),
        ]);

        if (!blocksRes.error && Array.isArray(blocksRes.data)) {
          const sorted = sortBlocksByTime(blocksRes.data);
          replaceBlocks(sorted);
          await persistLocalBlocks(sorted);
          setSyncError(null);
        } else if (blocksRes.error) {
          console.warn('Erro ao buscar blocos no Supabase:', blocksRes.error.message);
          setSyncError('Não foi possível sincronizar a rotina. Exibindo os dados locais.');
          if (!cachedBlocks.length) replaceBlocks([]);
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
        } else if (profileRes.error) {
          console.warn('Erro ao buscar perfil no Supabase:', profileRes.error.message);
          setSyncError((current) => current || 'Não foi possível sincronizar suas preferências.');
        }

        if (!recurrencesRes.error && Array.isArray(recurrencesRes.data)) {
          const remoteRuleIds = new Set(recurrencesRes.data.map((rule) => rule.id));
          const cachedRulesToSync = cachedRecurrences.filter(
            (rule) => rule.active !== false && !remoteRuleIds.has(rule.id)
          );
          cachedRecurrences = [...recurrencesRes.data, ...cachedRulesToSync];
          replaceRecurrences(cachedRecurrences);
          await persistLocalRecurrences(cachedRecurrences);

          if (cachedRulesToSync.length) {
            const { error } = await supabase
              .from('routine_recurrences')
              .insert(cachedRulesToSync);
            if (error) {
              console.warn('Erro ao sincronizar recorrências locais:', error.message);
              setSyncError((current) => current || 'Algumas recorrências locais não sincronizaram.');
            }
          }
        } else if (recurrencesRes.error) {
          console.warn('Erro ao buscar recorrências no Supabase:', recurrencesRes.error.message);
          setSyncError(
            (current) =>
              current ||
              'Não foi possível sincronizar as atividades recorrentes. Verifique se a migração de recorrências foi aplicada no Supabase.'
          );
        }

        const activeRecurrences = cachedRecurrences.filter((rule) => rule.active !== false);
        const remoteBlocks = blocksRes.data || cachedBlocks;
        const remoteBlockIds = new Set(remoteBlocks.map((block) => block.id));
        const missingCachedOccurrences = cachedBlocks.filter(
          (block) => block.recurrence_id && !remoteBlockIds.has(block.id)
        );
        const currentBlocks = [
          ...remoteBlocks,
          ...missingCachedOccurrences,
        ];
        const horizon = addDaysISO(getTodayISO(), 365);
        const recurrenceKeys = new Set(
          currentBlocks.map((block) => `${block.recurrence_id || ''}:${block.date}`)
        );
        const generatedBlocks = [];
        const advancedRules = activeRecurrences.map((rule) => {
          const firstGeneratedDate =
            rule.generated_through && rule.generated_through >= rule.starts_on
              ? addDaysISO(rule.generated_through, 1)
              : rule.starts_on;
          const nextDate =
            firstGeneratedDate < getTodayISO() ? getTodayISO() : firstGeneratedDate;
          const dates = getRecurrenceDates(rule, nextDate, horizon);
          for (const date of dates) {
            const key = `${rule.id}:${date}`;
            if (recurrenceKeys.has(key)) continue;
            recurrenceKeys.add(key);
            generatedBlocks.push(buildRecurringBlock(rule, date, user.id, generateUUID()));
          }
          return { ...rule, generated_through: horizon };
        });

        const mergedBlocks = sortBlocksByTime([...currentBlocks, ...generatedBlocks]);
        replaceBlocks(mergedBlocks);
        await persistLocalBlocks(mergedBlocks);
        replaceRecurrences(advancedRules);
        await persistLocalRecurrences(advancedRules);

        const blocksToSync = [...missingCachedOccurrences, ...generatedBlocks];
        if (blocksToSync.length) {
          const { error } = await supabase.from('routine_blocks').insert(blocksToSync);
          if (error) {
            console.warn('Erro ao materializar ocorrências recorrentes:', error.message);
            setSyncError((current) => current || 'Algumas atividades recorrentes não sincronizaram.');
          }
        }

        for (const rule of advancedRules) {
          if (rule.generated_through !== cachedRecurrences.find((item) => item.id === rule.id)?.generated_through) {
            const { error } = await supabase
              .from('routine_recurrences')
              .update({ generated_through: rule.generated_through })
              .eq('id', rule.id)
              .eq('user_id', user.id);
            if (error) {
              console.warn('Erro ao avançar horizonte da recorrência:', error.message);
            }
          }
        }
      } else {
        replaceRecurrences(cachedRecurrences);
      }
    } catch (error) {
      console.error('Falha ao atualizar a rotina:', error);
      setSyncError('Falha ao atualizar a rotina. Verifique sua conexão e tente novamente.');
    } finally {
      setInitialLoading(false);
      setSyncing(false);
    }
  }, [
    user?.id,
    storageKey,
    scheduleKey,
    shutdownsKey,
    recurrencesKey,
    persistLocalBlocks,
    persistLocalRecurrences,
    replaceBlocks,
    replaceRecurrences,
  ]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshBlocks();
    });

    return () => {
      active = false;
    };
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
      const alreadyExists = blocksRef.current.some(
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

    const updated = sortBlocksByTime([newBlock, ...blocksRef.current]);
    replaceBlocks(updated);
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
      blocksRef.current.map((b) => {
        if (b.id !== blockId) return b;
        updatedTarget = { ...b, ...changes };
        return updatedTarget;
      })
    );

    replaceBlocks(updated);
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
    const updated = blocksRef.current.filter((b) => b.id !== blockId);
    replaceBlocks(updated);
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
    const target = blocksRef.current.find((block) => block.id === blockId);
    if (!target || target.status === 'running') return false;
    const plannedMinutes = Number(target.planned_minutes) || 0;
    if (plannedMinutes > 0 && (Number(target.actual_minutes) || 0) >= plannedMinutes) return false;

    const nowIso = new Date().toISOString();
    const updated = blocksRef.current.map((b) =>
      b.id === blockId ? { ...b, status: 'running', timer_started_at: nowIso } : { ...b }
    );
    replaceBlocks(updated);
    await persistLocalBlocks(updated);

    if (user?.id && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('routine_blocks')
        .update({ status: 'running', timer_started_at: nowIso })
        .eq('id', blockId)
        .eq('user_id', user.id);
      if (error) console.warn('Erro ao iniciar cronômetro no Supabase:', error.message);
    }
    return true;
  }

  const stopTimer = useCallback(async (blockId, { automatic = false } = {}) => {
    if (autoStoppingBlockIds.current.has(blockId)) return null;
    autoStoppingBlockIds.current.add(blockId);
    try {
      const target = blocksRef.current.find((b) => b.id === blockId);
      if (!target || target.status !== 'running') return null;

      const { addedMinutes, actualMinutes: nextActual, reachedPlan } =
        getTimerCompletion(target);
      const finishedBlock = {
        ...target,
        actual_minutes: nextActual,
        status: 'completed',
        timer_started_at: null,
      };

      const updated = blocksRef.current.map((b) => (b.id === blockId ? finishedBlock : b));
      replaceBlocks(updated);
      await persistLocalBlocks(updated);

      if (user?.id && isSupabaseConfigured && supabase) {
        const { error } = await supabase
          .from('routine_blocks')
          .update({
            actual_minutes: nextActual,
            status: 'completed',
            timer_started_at: null,
          })
          .eq('id', blockId)
          .eq('user_id', user.id);
        if (error) console.warn('Erro ao encerrar cronômetro no Supabase:', error.message);
      }

      return { block: finishedBlock, addedMinutes, automatic: automatic || reachedPlan };
    } finally {
      autoStoppingBlockIds.current.delete(blockId);
    }
  }, [user?.id, persistLocalBlocks, replaceBlocks]);

  useEffect(() => {
    let active = true;
    const finishExpiredTimers = async () => {
      if (!active || ['background', 'inactive'].includes(AppState.currentState)) return;

      const expired = blocks.filter((block) => {
        try {
          return hasReachedPlannedDuration(block);
        } catch (error) {
          console.warn('Cronômetro com horário inválido:', error);
          return false;
        }
      });

      for (const block of expired) {
        if (autoStoppingBlockIds.current.has(block.id)) continue;
        try {
          await stopTimer(block.id, { automatic: true });
        } catch (error) {
          console.warn('Não foi possível encerrar automaticamente a atividade:', error);
        }
      }
    };

    const interval = setInterval(finishExpiredTimers, 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') finishExpiredTimers();
    });
    finishExpiredTimers();

    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [blocks, stopTimer]);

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

  async function addRecurrence({
    title,
    category,
    categoryColor,
    weekdays = [],
    startsOn = selectedDate,
    endsOn = null,
    plannedStart = '09:00',
    plannedMinutes = 30,
    executionMode = 'focused',
    notes = '',
  }) {
    if (!user?.id) return null;

    const validWeekdays = [...new Set(weekdays.map(Number).filter((day) => day >= 0 && day <= 6))];
    if (!validWeekdays.length || !title?.trim()) return null;

    const horizon = addDaysISO(getTodayISO(), 365);
    const rule = {
      id: generateUUID(),
      user_id: user.id,
      title: title.trim(),
      category,
      category_color: categoryColor,
      weekdays: validWeekdays,
      planned_start: plannedStart,
      planned_minutes: Math.max(1, Number(plannedMinutes) || 30),
      execution_mode: executionMode === 'parallel' ? 'parallel' : 'focused',
      notes: notes.trim(),
      starts_on: startsOn,
      ends_on: endsOn || null,
      generated_through: horizon,
      active: true,
      created_at: new Date().toISOString(),
    };

    const nextRecurrences = [...recurrencesRef.current, rule];
    const knownDates = new Set(
      blocksRef.current.map((block) => `${block.recurrence_id || ''}:${block.date}`)
    );
    const firstOccurrenceDate = startsOn < getTodayISO() ? getTodayISO() : startsOn;
    const generated = getRecurrenceDates(rule, firstOccurrenceDate, horizon)
      .filter((date) => !knownDates.has(`${rule.id}:${date}`))
      .map((date) => buildRecurringBlock(rule, date, user.id, generateUUID()));
    const nextBlocks = sortBlocksByTime([...blocksRef.current, ...generated]);

    replaceRecurrences(nextRecurrences);
    replaceBlocks(nextBlocks);
    await Promise.all([
      persistLocalRecurrences(nextRecurrences),
      persistLocalBlocks(nextBlocks),
    ]);

    if (isSupabaseConfigured && supabase) {
      const { error: ruleError } = await supabase.from('routine_recurrences').insert(rule);
      if (ruleError) {
        console.warn('Erro ao salvar recorrência no Supabase:', ruleError.message);
        setSyncError('A recorrência foi salva localmente, mas não sincronizou com o Supabase.');
      }

      if (generated.length) {
        const { error: blocksError } = await supabase.from('routine_blocks').insert(generated);
        if (blocksError) {
          console.warn('Erro ao salvar ocorrências recorrentes:', blocksError.message);
          setSyncError('As ocorrências foram salvas localmente, mas não sincronizaram com o Supabase.');
        }
      }
    }

    return { rule, count: generated.length, blocks: generated };
  }

  async function updateRecurrence(ruleId, changes) {
    const currentRecurrences = recurrencesRef.current;
    const target = currentRecurrences.find((rule) => rule.id === ruleId && rule.active !== false);
    if (!target || !user?.id) return null;

    const nextRule = {
      ...target,
      ...changes,
      weekdays: changes.weekdays
        ? [...new Set(changes.weekdays.map(Number).filter((day) => day >= 0 && day <= 6))]
        : target.weekdays,
      generated_through: addDaysISO(getTodayISO(), 365),
    };
    const today = getTodayISO();
    const preservedBlocks = blocksRef.current.filter(
      (block) =>
        block.recurrence_id !== ruleId ||
        block.date < today ||
        block.status !== 'planned'
    );
    const knownDates = new Set(
      preservedBlocks.map((block) => `${block.recurrence_id || ''}:${block.date}`)
    );
    const generated = getRecurrenceDates(nextRule, today, nextRule.generated_through)
      .filter((date) => !knownDates.has(`${ruleId}:${date}`))
      .map((date) => buildRecurringBlock(nextRule, date, user.id, generateUUID()));
    const nextBlocks = sortBlocksByTime([...preservedBlocks, ...generated]);
    const nextRecurrences = currentRecurrences.map((rule) =>
      rule.id === ruleId ? nextRule : rule
    );

    replaceRecurrences(nextRecurrences);
    replaceBlocks(nextBlocks);
    await Promise.all([
      persistLocalRecurrences(nextRecurrences),
      persistLocalBlocks(nextBlocks),
    ]);

    if (isSupabaseConfigured && supabase) {
      const { error: ruleError } = await supabase
        .from('routine_recurrences')
        .update({
          title: nextRule.title,
          category: nextRule.category,
          category_color: nextRule.category_color,
          weekdays: nextRule.weekdays,
          planned_start: nextRule.planned_start,
          planned_minutes: nextRule.planned_minutes,
          execution_mode: nextRule.execution_mode,
          notes: nextRule.notes,
          starts_on: nextRule.starts_on,
          ends_on: nextRule.ends_on,
          generated_through: nextRule.generated_through,
        })
        .eq('id', ruleId)
        .eq('user_id', user.id);
      if (ruleError) {
        console.warn('Erro ao atualizar recorrência no Supabase:', ruleError.message);
        setSyncError('A alteração recorrente foi salva localmente, mas não sincronizou.');
      }

      const { error: deleteError } = await supabase
        .from('routine_blocks')
        .delete()
        .eq('recurrence_id', ruleId)
        .eq('status', 'planned')
        .gte('date', today);
      if (deleteError) {
        console.warn('Erro ao substituir ocorrências futuras:', deleteError.message);
      }
      if (generated.length) {
        const { error } = await supabase.from('routine_blocks').insert(generated);
        if (error) console.warn('Erro ao gerar novas ocorrências:', error.message);
      }
    }

    return { rule: nextRule, blocks: generated };
  }

  async function deleteRecurrence(ruleId) {
    const currentRecurrences = recurrencesRef.current;
    const target = currentRecurrences.find((rule) => rule.id === ruleId && rule.active !== false);
    if (!target || !user?.id) return false;

    const today = getTodayISO();
    const nextRecurrences = currentRecurrences.map((rule) =>
      rule.id === ruleId ? { ...rule, active: false } : rule
    );
    const nextBlocks = blocksRef.current.filter(
      (block) =>
        block.recurrence_id !== ruleId ||
        block.date < today ||
        block.status !== 'planned'
    );

    replaceRecurrences(nextRecurrences);
    replaceBlocks(nextBlocks);
    await Promise.all([
      persistLocalRecurrences(nextRecurrences),
      persistLocalBlocks(nextBlocks),
    ]);

    if (isSupabaseConfigured && supabase) {
      const { error: ruleError } = await supabase
        .from('routine_recurrences')
        .update({ active: false })
        .eq('id', ruleId)
        .eq('user_id', user.id);
      if (ruleError) {
        console.warn('Erro ao desativar recorrência no Supabase:', ruleError.message);
      }

      const { error: blocksError } = await supabase
        .from('routine_blocks')
        .delete()
        .eq('recurrence_id', ruleId)
        .eq('status', 'planned')
        .gte('date', today);
      if (blocksError) {
        console.warn('Erro ao excluir ocorrências futuras:', blocksError.message);
      }
    }

    return true;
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
        recurrences,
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
        syncError,
        refreshBlocks,
        addBlock,
        addRecurrence,
        updateRecurrence,
        deleteRecurrence,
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