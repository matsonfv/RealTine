import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { storageService } from '../services/storageService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { addDaysISO, generateUUID, getBlockDivergence, getTodayISO } from '../utils/helpers';

const DEFAULT_SCHEDULE = {
  dayStartHour: '07:00',
  dayEndHour: '23:00',
  dailyLimitMinutes: 480, // 8h produtivas realistas
};

const RoutineContext = createContext({});

export function RoutineProvider({ children }) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [activeCycle, setActiveCycle] = useState(null);
  const [scheduleSettings, setScheduleSettings] = useState(DEFAULT_SCHEDULE);
  const [syncing, setSyncing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const refreshBlocks = useCallback(async () => {
    if (!user?.id) return;
    setSyncing(true);
    try {
      if (isSupabaseConfigured && supabase) {
        // Busca blocos, ciclo ativo e configuracoes de horario em paralelo
        const [blocksRes, cycleRes, profileRes] = await Promise.all([
          supabase
            .from('routine_blocks')
            .select('*')
            .eq('user_id', user.id)
            .order('planned_start', { ascending: true }),
          supabase
            .from('audit_cycles')
            .select('*')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('profiles')
            .select('day_start_hour, day_end_hour, daily_limit_minutes')
            .eq('id', user.id)
            .single(),
        ]);

        if (!blocksRes.error && blocksRes.data) {
          setBlocks(blocksRes.data);
          await storageService.saveBlocks(user.id, blocksRes.data);
        }

        if (!cycleRes.error) {
          setActiveCycle(cycleRes.data || null);
          await storageService.saveAuditCycle(user.id, cycleRes.data || null);
        }

        if (!profileRes.error && profileRes.data) {
          const nextSchedule = {
            dayStartHour: profileRes.data.day_start_hour || '07:00',
            dayEndHour: profileRes.data.day_end_hour || '23:00',
            dailyLimitMinutes: Number(profileRes.data.daily_limit_minutes) || 480,
          };
          setScheduleSettings(nextSchedule);
          await storageService.saveScheduleSettings(user.id, nextSchedule);
        }
      } else {
        const localBlocks = await storageService.loadBlocks(user.id);
        setBlocks(localBlocks);
      }
    } catch (err) {
      console.error('Erro ao sincronizar dados:', err);
    } finally {
      setSyncing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setBlocks([]);
      setActiveCycle(null);
      setScheduleSettings(DEFAULT_SCHEDULE);
      setInitialLoading(false);
      return;
    }

    let isMounted = true;

    async function bootstrapData() {
      setInitialLoading(true);
      const [localBlocks, localCycle, localSchedule] = await Promise.all([
        storageService.loadBlocks(user.id),
        storageService.loadAuditCycle(user.id),
        storageService.loadScheduleSettings(user.id),
      ]);

      if (isMounted) {
        if (localBlocks.length > 0) setBlocks(localBlocks);
        if (localCycle) setActiveCycle(localCycle);
        if (localSchedule) setScheduleSettings(localSchedule);
        if (localBlocks.length > 0) setInitialLoading(false);
      }

      await refreshBlocks();
      if (isMounted) setInitialLoading(false);
    }

    bootstrapData();

    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel(`routine_blocks_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'routine_blocks', filter: `user_id=eq.${user.id}` },
        (payload) => {
          setBlocks((prev) => {
            let next = [...prev];
            if (payload.eventType === 'INSERT') {
              const exists = next.some((item) => item.id === payload.new.id);
              next = exists ? next : [...next, payload.new];
            } else if (payload.eventType === 'UPDATE') {
              next = next.map((item) => (item.id === payload.new.id ? payload.new : item));
            } else if (payload.eventType === 'DELETE') {
              next = next.filter((item) => item.id !== payload.old.id);
            }
            next.sort((a, b) => (a.planned_start || '').localeCompare(b.planned_start || ''));
            storageService.saveBlocks(user.id, next);
            return next;
          });
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id, refreshBlocks]);

  const shiftDate = useCallback((deltaDays) => {
    setSelectedDate((prev) => addDaysISO(prev, deltaDays));
  }, []);

  const addBlock = useCallback(
    async ({
      title,
      category = 'Estudo',
      categoryColor = '#38BDF8',
      date,
      plannedStart = '08:00',
      plannedMinutes = 30,
      actualMinutes = 0,
      isUnplanned = false,
      deviationReason = null,
      notes = '',
      executionMode = 'focused',
      energyLevel = null,
      moodTag = null,
    }) => {
      if (!user?.id) return null;

      const newBlock = {
        id: generateUUID(),
        user_id: user.id,
        title: title.trim(),
        category,
        category_color: categoryColor,
        date: date || selectedDate || getTodayISO(),
        planned_start: plannedStart,
        planned_minutes: isUnplanned ? 0 : Number(plannedMinutes) || 0,
        actual_minutes: Number(actualMinutes) || 0,
        status: isUnplanned ? 'unplanned' : Number(actualMinutes) > 0 ? 'completed' : 'planned',
        timer_started_at: null,
        deviation_reason: deviationReason,
        notes: (notes || '').trim(),
        updated_at: new Date().toISOString(),
        execution_mode: executionMode,
        energy_level: energyLevel,
        mood_tag: moodTag,
      };

      setBlocks((prev) => {
        const sorted = [...prev, newBlock].sort((a, b) =>
          (a.planned_start || '').localeCompare(b.planned_start || '')
        );
        storageService.saveBlocks(user.id, sorted);
        return sorted;
      });

      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('routine_blocks').insert(newBlock);
        if (error) console.error('Erro ao inserir bloco:', error.message);
      }

      return newBlock;
    },
    [user?.id, selectedDate]
  );

  const updateBlock = useCallback(
    async (blockId, updates) => {
      setBlocks((prev) => {
        const updated = prev.map((b) =>
          b.id === blockId ? { ...b, ...updates, updated_at: new Date().toISOString() } : b
        );
        updated.sort((a, b) => (a.planned_start || '').localeCompare(b.planned_start || ''));
        if (user?.id) storageService.saveBlocks(user.id, updated);
        return updated;
      });

      if (user?.id && isSupabaseConfigured && supabase) {
        await supabase
          .from('routine_blocks')
          .update(updates)
          .eq('id', blockId)
          .eq('user_id', user.id);
      }
    },
    [user?.id]
  );

  const deleteBlock = useCallback(
    async (blockId) => {
      setBlocks((prev) => {
        const filtered = prev.filter((b) => b.id !== blockId);
        if (user?.id) storageService.saveBlocks(user.id, filtered);
        return filtered;
      });

      if (user?.id && isSupabaseConfigured && supabase) {
        await supabase.from('routine_blocks').delete().eq('id', blockId).eq('user_id', user.id);
      }
    },
    [user?.id]
  );

  async function startTimer(blockId) {
    const runningBlock = blocks.find((b) => b.status === 'running' && b.id !== blockId);
    if (runningBlock) {
      await stopTimer(runningBlock.id);
    }
    await updateBlock(blockId, {
      status: 'running',
      timer_started_at: new Date().toISOString(),
    });
  }

  async function stopTimer(blockId) {
    const target = blocks.find((b) => b.id === blockId);
    if (!target || !target.timer_started_at) return null;

    const elapsedMs = Date.now() - new Date(target.timer_started_at).getTime();
    const elapsedMinutes = Math.max(1, Math.round(elapsedMs / 60000));
    const totalActual = (Number(target.actual_minutes) || 0) + elapsedMinutes;

    const updates = {
      actual_minutes: totalActual,
      status: target.planned_minutes === 0 ? 'unplanned' : 'completed',
      timer_started_at: null,
    };

    await updateBlock(blockId, updates);
    const updatedBlock = { ...target, ...updates };
    return { block: updatedBlock, divergence: getBlockDivergence(updatedBlock) };
  }

  // Inicia um novo Ciclo de Auditoria (3, 7 ou 14 dias)
  async function startAuditCycle(durationDays = 7) {
    if (!user?.id) return;
    const start = getTodayISO();
    const end = addDaysISO(start, durationDays - 1);

    // Encerra ciclo anterior se houver
    if (activeCycle?.id && isSupabaseConfigured && supabase) {
      await supabase
        .from('audit_cycles')
        .update({ status: 'completed' })
        .eq('id', activeCycle.id)
        .eq('user_id', user.id);
    }

    const newCycle = {
      id: generateUUID(),
      user_id: user.id,
      duration_days: durationDays,
      start_date: start,
      end_date: end,
      status: 'active',
      created_at: new Date().toISOString(),
    };

    setActiveCycle(newCycle);
    await storageService.saveAuditCycle(user.id, newCycle);

    if (isSupabaseConfigured && supabase) {
      await supabase.from('audit_cycles').insert(newCycle);
    }
  }

  async function finishAuditCycle() {
    if (!user?.id || !activeCycle) return;
    const cycleId = activeCycle.id;
    setActiveCycle(null);
    await storageService.saveAuditCycle(user.id, null);

    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('audit_cycles')
        .update({ status: 'completed' })
        .eq('id', cycleId)
        .eq('user_id', user.id);
    }
  }

  // Salva janela horaria e limite diario realista do usuario
  async function updateScheduleSettings(nextSettings) {
    if (!user?.id) return;
    const sanitized = {
      dayStartHour: nextSettings.dayStartHour || '07:00',
      dayEndHour: nextSettings.dayEndHour || '23:00',
      dailyLimitMinutes: Math.max(60, Number(nextSettings.dailyLimitMinutes) || 480),
    };

    setScheduleSettings(sanitized);
    await storageService.saveScheduleSettings(user.id, sanitized);

    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('profiles')
        .update({
          day_start_hour: sanitized.dayStartHour,
          day_end_hour: sanitized.dayEndHour,
          daily_limit_minutes: sanitized.dailyLimitMinutes,
        })
        .eq('id', user.id);
    }
  }

  // Ritual de Fechamento: migra blocos nao concluidos de um dia para o dia seguinte
  async function migrateUnfinishedToTomorrow(fromDateISO) {
    const targetDate = addDaysISO(fromDateISO, 1);
    const unfinished = blocks.filter(
      (b) => b.date === fromDateISO && b.status === 'planned' && (Number(b.actual_minutes) || 0) === 0
    );

    for (const item of unfinished) {
      await addBlock({
        title: item.title,
        category: item.category,
        categoryColor: item.category_color,
        date: targetDate,
        plannedStart: item.planned_start,
        plannedMinutes: item.planned_minutes,
        actualMinutes: 0,
        isUnplanned: false,
        notes: item.notes ? `${item.notes} (Migrado)` : 'Migrado do fechamento do dia',
      });
    }

    return unfinished.length;
  }

  // Aplica o template de "Dia Ideal Baseado na Sua Realidade" na data escolhida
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

  const todayBlocks = blocks.filter((b) => b.date === getTodayISO());
  const selectedBlocks = blocks.filter((b) => b.date === selectedDate);

  return (
    <RoutineContext.Provider
      value={{
        blocks,
        todayBlocks,
        selectedBlocks,
        selectedDate,
        setSelectedDate,
        shiftDate,
        activeCycle,
        startAuditCycle,
        finishAuditCycle,
        scheduleSettings,
        updateScheduleSettings,
        migrateUnfinishedToTomorrow,
        applyRealisticTemplate,
        syncing,
        initialLoading,
        refreshBlocks,
        addBlock,
        updateBlock,
        deleteBlock,
        startTimer,
        stopTimer,
      }}
    >
      {children}
    </RoutineContext.Provider>
  );
}

export const useRoutine = () => useContext(RoutineContext);