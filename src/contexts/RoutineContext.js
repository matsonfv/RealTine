import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { storageService } from '../services/storageService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { generateUUID, getTodayISO } from '../utils/helpers';

const RoutineContext = createContext({});

export function RoutineProvider({ children }) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState([]);
  const [syncing, setSyncing] = useState(false);

  // Carrega primeiro do AsyncStorage (instantaneo) e sincroniza com Supabase Realtime
  useEffect(() => {
    if (!user?.id) {
      setBlocks([]);
      return;
    }

    let isMounted = true;

    async function bootstrapData() {
      // 1. Leitura local imediata (garante funcionamento offline/reabertura rapida)
      const localBlocks = await storageService.loadBlocks(user.id);
      if (isMounted && localBlocks.length > 0) {
        setBlocks(localBlocks);
      }

      // 2. Busca na nuvem para manter sincronizado entre dispositivos
      if (isSupabaseConfigured && supabase) {
        setSyncing(true);
        const { data, error } = await supabase
          .from('routine_blocks')
          .select('*')
          .eq('user_id', user.id)
          .order('planned_start', { ascending: true });

        if (!error && data && isMounted) {
          setBlocks(data);
          await storageService.saveBlocks(user.id, data);
        }
        if (isMounted) setSyncing(false);
      }
    }

    bootstrapData();

    // 3. Inscricao no Supabase Realtime (atualizacoes automaticas em tempo real)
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
  }, [user?.id]);

  // Funcao auxiliar: atualiza estado local + AsyncStorage imediatamente
  async function persistLocally(updatedList) {
    const sorted = [...updatedList].sort((a, b) =>
      (a.planned_start || '').localeCompare(b.planned_start || '')
    );
    setBlocks(sorted);
    if (user?.id) {
      await storageService.saveBlocks(user.id, sorted);
    }
  }

  // Criar novo bloco planejado ou registro manual nao planejado
  async function addBlock({
    title,
    category,
    categoryColor,
    plannedStart = '08:00',
    plannedMinutes = 30,
    actualMinutes = 0,
    isUnplanned = false,
    deviationReason = null,
    notes = '',
  }) {
    if (!user?.id) return;

    const newBlock = {
      id: generateUUID(),
      user_id: user.id,
      title: title.trim(),
      category,
      category_color: categoryColor,
      date: getTodayISO(),
      planned_start: plannedStart,
      planned_minutes: isUnplanned ? 0 : Number(plannedMinutes) || 0,
      actual_minutes: Number(actualMinutes) || 0,
      status: isUnplanned ? 'unplanned' : Number(actualMinutes) > 0 ? 'completed' : 'planned',
      timer_started_at: null,
      deviation_reason: deviationReason,
      notes: notes.trim(),
      updated_at: new Date().toISOString(),
    };

    await persistLocally([...blocks, newBlock]);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('routine_blocks').insert(newBlock);
      if (error) console.error('Erro ao inserir no Supabase:', error.message);
    }
  }

  // Atualizar qualquer campo de um bloco existente
  async function updateBlock(blockId, updates) {
    const target = blocks.find((b) => b.id === blockId);
    if (!target) return;

    const updatedBlock = {
      ...target,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    const updatedList = blocks.map((b) => (b.id === blockId ? updatedBlock : b));
    await persistLocally(updatedList);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('routine_blocks')
        .update(updates)
        .eq('id', blockId)
        .eq('user_id', user.id);
      if (error) console.error('Erro ao atualizar no Supabase:', error.message);
    }
  }

  // Excluir bloco
  async function deleteBlock(blockId) {
    const updatedList = blocks.filter((b) => b.id !== blockId);
    await persistLocally(updatedList);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('routine_blocks')
        .delete()
        .eq('id', blockId)
        .eq('user_id', user.id);
      if (error) console.error('Erro ao excluir no Supabase:', error.message);
    }
  }

  // Inicia o cronometro persistente (salva o timestamp exato para sobreviver ao fechamento do app)
  async function startTimer(blockId) {
    // Se outro bloco ja estiver rodando, para ele primeiro
    const runningBlock = blocks.find((b) => b.status === 'running' && b.id !== blockId);
    if (runningBlock) {
      await stopTimer(runningBlock.id);
    }

    await updateBlock(blockId, {
      status: 'running',
      timer_started_at: new Date().toISOString(),
    });
  }

  // Para o cronometro, soma o tempo decorrido aos minutos reais e marca como concluido
  async function stopTimer(blockId) {
    const target = blocks.find((b) => b.id === blockId);
    if (!target || !target.timer_started_at) return;

    const elapsedMs = Date.now() - new Date(target.timer_started_at).getTime();
    const elapsedMinutes = Math.max(1, Math.round(elapsedMs / 60000));
    const totalActual = (Number(target.actual_minutes) || 0) + elapsedMinutes;

    await updateBlock(blockId, {
      actual_minutes: totalActual,
      status: target.planned_minutes === 0 ? 'unplanned' : 'completed',
      timer_started_at: null,
    });
  }

  const todayBlocks = blocks.filter((b) => b.date === getTodayISO());

  return (
    <RoutineContext.Provider
      value={{
        blocks,
        todayBlocks,
        syncing,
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