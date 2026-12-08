export function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

// Formata objeto Date local em YYYY-MM-DD
export function formatDateISO(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO() {
  return formatDateISO(new Date());
}

// Soma ou subtrai dias a partir de uma data YYYY-MM-DD
export function addDaysISO(dateISO, deltaDays) {
  const [y, m, d] = String(dateISO).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return formatDateISO(dt);
}

// Exibe rotulo amigavel (Hoje, Ontem, Amanhã ou "Seg, 02/12")
export function formatFriendlyDate(dateISO) {
  const today = getTodayISO();
  if (dateISO === today) return 'Hoje';
  if (dateISO === addDaysISO(today, -1)) return 'Ontem';
  if (dateISO === addDaysISO(today, 1)) return 'Amanhã';

  const [y, m, d] = String(dateISO).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return `${weekdays[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

// Diferenca em dias inteiros entre duas datas YYYY-MM-DD
export function diffDaysISO(startISO, endISO) {
  const [sy, sm, sd] = String(startISO).split('-').map(Number);
  const [ey, em, ed] = String(endISO).split('-').map(Number);
  const s = new Date(sy, sm - 1, sd);
  const e = new Date(ey, em - 1, ed);
  return Math.round((e - s) / 86400000);
}

export function formatMinutes(totalMinutes = 0) {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatSecondsClock(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function timeToMinutes(timeStr = '08:00') {
  const value = String(timeStr).trim();
  if (/^\d{1,2}$/.test(value)) {
    const hour = Number(value);
    return hour >= 0 && hour <= 23 ? hour * 60 : 480;
  }

  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 480;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return h * 60 + m;
}

export function minutesToTime(totalMinutes = 0) {
  const clamped = Math.min(1439, Math.max(0, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function sortBlocksByTime(blocks = []) {
  return [...blocks].sort((a, b) => {
    const dateOrder = String(a.date || '').localeCompare(String(b.date || ''));
    return dateOrder || timeToMinutes(a.planned_start) - timeToMinutes(b.planned_start);
  });
}

export function getBlockDivergence(block) {
  const planned = Number(block.planned_minutes) || 0;
  const actual = Number(block.actual_minutes) || 0;
  const diff = actual - planned;

  if (block.status === 'unplanned' || (planned === 0 && actual > 0)) {
    return { diff: actual, type: 'unplanned', label: 'Imprevisto', needsReason: true };
  }
  if (actual === 0) {
    return { diff: -planned, type: 'pending', label: 'Pendente', needsReason: false };
  }

  const threshold = Math.max(5, planned * 0.15);
  if (diff > threshold) {
    return { diff, type: 'overrun', label: `+${formatMinutes(diff)} além`, needsReason: true };
  }
  if (diff < -threshold) {
    return { diff, type: 'saved', label: `-${formatMinutes(Math.abs(diff))} ganho`, needsReason: true };
  }
  return { diff, type: 'exact', label: 'Na meta', needsReason: false };
}

export function buildTimelineWithGaps(blocks = [], dayStart = '07:00', dayEnd = '23:00') {
  if (!blocks.length) return [];

  const sorted = [...blocks].sort(
    (a, b) => timeToMinutes(a.planned_start) - timeToMinutes(b.planned_start)
  );

  const items = [];
  const startMin = timeToMinutes(dayStart);
  const endMin = timeToMinutes(dayEnd);
  let cursor = startMin;

  sorted.forEach((block) => {
    const bStart = timeToMinutes(block.planned_start);
    const duration = Math.max(Number(block.planned_minutes) || 0, Number(block.actual_minutes) || 0, 15);
    const bEnd = Math.min(1439, bStart + duration);

    if (bStart - cursor >= 30) {
      items.push({
        itemType: 'gap',
        id: `gap_${cursor}_${bStart}`,
        start: minutesToTime(cursor),
        end: minutesToTime(bStart),
        durationMinutes: bStart - cursor,
      });
    }

    items.push({
      itemType: 'block',
      id: block.id,
      block,
      plannedEnd: minutesToTime(bStart + (Number(block.planned_minutes) || 0)),
      actualEnd: minutesToTime(bStart + (Number(block.actual_minutes) || 0)),
    });

    cursor = Math.max(cursor, bEnd);
  });

  if (endMin - cursor >= 60) {
    items.push({
      itemType: 'gap',
      id: `gap_${cursor}_${endMin}`,
      start: minutesToTime(cursor),
      end: minutesToTime(endMin),
      durationMinutes: endMin - cursor,
    });
  }

  return items;
}

export function calculateRealismIndex(blocks = []) {
  const focused = blocks.filter((b) => (b.execution_mode || 'focused') !== 'parallel');
  if (!focused.length) return 100;

  let totalBase = 0;
  let totalDeviation = 0;

  focused.forEach((b) => {
    const planned = Number(b.planned_minutes) || 0;
    const actual = Number(b.actual_minutes) || 0;
    if (planned > 0 || actual > 0) {
      totalBase += Math.max(planned, actual);
      totalDeviation += Math.abs(actual - planned);
    }
  });

  if (totalBase === 0) return 100;
  const score = Math.round((1 - totalDeviation / totalBase) * 100);
  return Math.max(0, Math.min(100, score));
}

// Filtra blocos dos ultimos N dias
export function filterBlocksByLastDays(blocks = [], days = 7) {
  const cutoff = addDaysISO(getTodayISO(), -(days - 1));
  return blocks.filter((b) => b.date >= cutoff);
}

// Agrupa por categoria para o grafico Planejado vs Realizado + Fator de Subestimacao
export function getCategoryAnalytics(blocks = []) {
  const map = {};
  blocks.forEach((b) => {
    const key = b.category || 'Outros';
    if (!map[key]) {
      map[key] = { name: key, color: b.category_color || '#38BDF8', planned: 0, actual: 0 };
    }
    map[key].planned += Number(b.planned_minutes) || 0;
    map[key].actual += Number(b.actual_minutes) || 0;
  });

  return Object.values(map)
    .map((item) => ({
      ...item,
      factor: item.planned > 0 ? Number((item.actual / item.planned).toFixed(2)) : null,
    }))
    .sort((a, b) => Math.max(b.planned, b.actual) - Math.max(a.planned, a.actual));
}

// Mapa de calor por turno (Manha, Tarde, Noite) medindo intensidade de desvios
export function getPeriodHeatmap(blocks = []) {
  const periods = [
    { key: 'morning', label: 'Manhã', range: '05h – 12h', deviations: 0, total: 0 },
    { key: 'afternoon', label: 'Tarde', range: '12h – 18h', deviations: 0, total: 0 },
    { key: 'night', label: 'Noite', range: '18h – 23h', deviations: 0, total: 0 },
  ];

  blocks.forEach((b) => {
    const mins = timeToMinutes(b.planned_start);
    const idx = mins < 720 ? 0 : mins < 1080 ? 1 : 2;
    periods[idx].total += 1;
    const div = getBlockDivergence(b);
    if (div.type === 'overrun' || div.type === 'unplanned' || b.deviation_reason) {
      periods[idx].deviations += 1;
    }
  });

  return periods.map((p) => ({
    ...p,
    rate: p.total > 0 ? Math.round((p.deviations / p.total) * 100) : 0,
  }));
}

// Soma total de minutos ignorando blocos paralelos (evita somar horas duplicadas no dia)
export function getFocusedTotals(blocks = []) {
  return blocks.reduce(
    (acc, b) => {
      const isParallel = (b.execution_mode || 'focused') === 'parallel';
      if (isParallel) {
        acc.parallelActual += Number(b.actual_minutes) || 0;
      } else {
        acc.planned += Number(b.planned_minutes) || 0;
        acc.actual += Number(b.actual_minutes) || 0;
      }
      return acc;
    },
    { planned: 0, actual: 0, parallelActual: 0 }
  );
}

// 1. Calibragem Automatica: calcula duracao real media por titulo parecido ou categoria
export function getCalibratedSuggestion(blocks = [], title = '', category = '') {
  const cleanTitle = title.trim().toLowerCase();
  const validLogs = blocks.filter((b) => (Number(b.actual_minutes) || 0) > 0);
  if (!validLogs.length) return null;

  // Prioridade 1: registros com titulo semelhante (minimo 2 ocorrencias)
  if (cleanTitle.length >= 3) {
    const byTitle = validLogs.filter((b) =>
      String(b.title || '').toLowerCase().includes(cleanTitle)
    );
    if (byTitle.length >= 2) {
      const avg = Math.round(
        byTitle.reduce((sum, b) => sum + Number(b.actual_minutes), 0) / byTitle.length
      );
      const rounded = Math.max(5, Math.round(avg / 5) * 5);
      return {
        suggestedMinutes: rounded,
        rawAverage: avg,
        sampleCount: byTitle.length,
        basis: `"${title.trim()}"`,
      };
    }
  }

  // Prioridade 2: media real da categoria selecionada (minimo 2 ocorrencias)
  if (category) {
    const byCat = validLogs.filter((b) => b.category === category);
    if (byCat.length >= 2) {
      const avg = Math.round(
        byCat.reduce((sum, b) => sum + Number(b.actual_minutes), 0) / byCat.length
      );
      const rounded = Math.max(5, Math.round(avg / 5) * 5);
      return {
        suggestedMinutes: rounded,
        rawAverage: avg,
        sampleCount: byCat.length,
        basis: `categoria ${category}`,
      };
    }
  }

  return null;
}

// 2. Cruzamento Energia x Categoria para a aba Resumo
export function getEnergyByCategory(blocks = []) {
  const map = {};

  blocks.forEach((b) => {
    const energy = Number(b.energy_level);
    if (!energy || energy < 1 || energy > 3) return;
    const key = b.category || 'Outros';
    if (!map[key]) {
      map[key] = { name: key, color: b.category_color || '#38BDF8', sum: 0, count: 0 };
    }
    map[key].sum += energy;
    map[key].count += 1;
  });

  return Object.values(map)
    .map((item) => {
      const avg = Number((item.sum / item.count).toFixed(1));
      const impact = avg >= 2.4 ? 'Recarrega' : avg >= 1.7 ? 'Neutro' : 'Drena energia';
      return { ...item, avg, impact };
    })
    .sort((a, b) => b.avg - a.avg);
}

// 3. Gerador de "Dia Ideal Baseado na Sua Realidade" usando os ultimos 7 dias
export function buildRealisticDayTemplate(blocks = [], dailyLimitMinutes = 480) {
  const recent = filterBlocksByLastDays(blocks, 7).filter(
    (b) => (Number(b.actual_minutes) || 0) > 0 && (b.execution_mode || 'focused') !== 'parallel'
  );
  if (!recent.length) return [];

  // Agrupa tarefas recorrentes por titulo normalizado + categoria
  const groups = {};
  recent.forEach((b) => {
    const key = `${String(b.title || '').trim().toLowerCase()}__${b.category}`;
    if (!groups[key]) {
      groups[key] = {
        title: b.title.trim(),
        category: b.category,
        categoryColor: b.category_color || '#38BDF8',
        startMinsSum: 0,
        actualSum: 0,
        count: 0,
      };
    }
    groups[key].startMinsSum += timeToMinutes(b.planned_start);
    groups[key].actualSum += Number(b.actual_minutes);
    groups[key].count += 1;
  });

  // Ordena por horario medio real e respeita o limite diario realista
  const candidates = Object.values(groups)
    .map((g) => {
      const avgStart = Math.round(g.startMinsSum / g.count / 15) * 15; // arredonda de 15 em 15 min
      const avgDur = Math.max(15, Math.round(g.actualSum / g.count / 5) * 5);
      return {
        title: g.title,
        category: g.category,
        categoryColor: g.categoryColor,
        plannedStart: minutesToTime(avgStart),
        plannedMinutes: avgDur,
        occurrences: g.count,
      };
    })
    .sort((a, b) => timeToMinutes(a.plannedStart) - timeToMinutes(b.plannedStart));

  const template = [];
  let accumulated = 0;

  for (const item of candidates) {
    if (accumulated + item.plannedMinutes <= dailyLimitMinutes) {
      template.push(item);
      accumulated += item.plannedMinutes;
    }
  }

  return template;
}