import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { storageService } from '../services/storageService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { generateUUID, getBlockDivergence, getTodayISO } from '../utils/helpers';

const RoutineContext = createContext({});

export function RoutineProvider({ children }) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState([]);
  const [syncing, setSyncing] = useState(false);

  // Funcao reutilizavel de recarregamento (usada no boot, botao Atualizar e pull-to-refresh)
  const refreshBlocks = useCallback(async () => {
    if (!user?.id) return;
    setSyncing(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('routine_blocks')
          .select('*')
          .eq('user_id', user.id)
          .order('planned_start', { ascending: true });

        if (!error && data) {
          setBlocks(data);
          await storageService.saveBlocks(user.id, data);
        }
      } else {
        const localBlocks = await storageService.loadBlocks(user.id);
        setBlocks(localBlocks);
      }
    } catch (err) {
      console.error('Erro ao atualizar blocos:', err);
    } finally {
      setSyncing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setBlocks([]);
      return;
    }

    let isMounted = true;

    async function bootstrapData() {
      const localBlocks = await storageService.loadBlocks(user.id);
      if (isMounted && localBlocks.length > 0) {
        setBlocks(localBlocks);
      }
      await refreshBlocks();
    }

    bootstrapData();

    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel(`routine_blocks_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'routine_blocks',
          filter: `user_id=eq.${user.id}`,
        },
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

  // Atualiza estado global + AsyncStorage usando callback funcional (seguro para criacoes em lote pela Tine)
  const addBlock = useCallback(
    async ({
      title,
      category = 'Estudo',
      categoryColor = '#38BDF8',
      date = getTodayISO(),
      plannedStart = '08:00',
      plannedMinutes = 30,
      actualMinutes = 0,
      isUnplanned = false,
      deviationReason = null,
      notes = '',
    }) => {
      if (!user?.id) return null;

      const newBlock = {
        id: generateUUID(),
        user_id: user.id,
        title: title.trim(),
        category,
        category_color: categoryColor,
        date,
        planned_start: plannedStart,
        planned_minutes: isUnplanned ? 0 : Number(plannedMinutes) || 0,
        actual_minutes: Number(actualMinutes) || 0,
        status: isUnplanned ? 'unplanned' : Number(actualMinutes) > 0 ? 'completed' : 'planned',
        timer_started_at: null,
        deviation_reason: deviationReason,
        notes: (notes || '').trim(),
        updated_at: new Date().toISOString(),
      };

      // Atualiza imediatamente a UI da Home e Espelho
      setBlocks((prev) => {
        const sorted = [...prev, newBlock].sort((a, b) =>
          (a.planned_start || '').localeCompare(b.planned_start || '')
        );
        storageService.saveBlocks(user.id, sorted);
        return sorted;
      });

      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('routine_blocks').insert(newBlock);
        if (error) console.error('Erro ao inserir no Supabase:', error.message);
      }

      return newBlock;
    },
    [user?.id]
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
        const { error } = await supabase
          .from('routine_blocks')
          .update(updates)
          .eq('id', blockId)
          .eq('user_id', user.id);
        if (error) console.error('Erro ao atualizar no Supabase:', error.message);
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
        const { error } = await supabase
          .from('routine_blocks')
          .delete()
          .eq('id', blockId)
          .eq('user_id', user.id);
        if (error) console.error('Erro ao excluir no Supabase:', error.message);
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

  // Para o cronometro e retorna o bloco atualizado + se houve desvio > 15% para abrir o DeviationModal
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
    const divergence = getBlockDivergence(updatedBlock);
    return { block: updatedBlock, divergence };
  }

  const todayBlocks = blocks.filter((b) => b.date === getTodayISO());

  return (
    <RoutineContext.Provider
      value={{
        blocks,
        todayBlocks,
        syncing,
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