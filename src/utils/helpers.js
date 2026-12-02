export function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

// Converte "HH:MM" para minutos desde 00:00
export function timeToMinutes(timeStr = '08:00') {
  const match = String(timeStr).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 480;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return h * 60 + m;
}

// Converte minutos desde 00:00 para "HH:MM"
export function minutesToTime(totalMinutes = 0) {
  const clamped = Math.min(1439, Math.max(0, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Motor de Calculo de Divergencia de um bloco
export function getBlockDivergence(block) {
  const planned = Number(block.planned_minutes) || 0;
  const actual = Number(block.actual_minutes) || 0;
  const diff = actual - planned;

  if (block.status === 'unplanned' || (planned === 0 && actual > 0)) {
    return { diff: actual, type: 'unplanned', label: 'Não planejado', needsReason: true };
  }
  if (actual === 0) {
    return { diff: -planned, type: 'pending', label: 'Pendente', needsReason: false };
  }

  const threshold = Math.max(5, planned * 0.15);
  if (diff > threshold) {
    return { diff, type: 'overrun', label: `+${formatMinutes(diff)} estouro`, needsReason: true };
  }
  if (diff < -threshold) {
    return { diff, type: 'saved', label: `-${formatMinutes(Math.abs(diff))} economizado`, needsReason: true };
  }
  return { diff, type: 'exact', label: 'Na meta (±15%)', needsReason: false };
}

// Monta a Dual Timeline intercalando blocos reais e lacunas vazias (>= 30 min)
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
  if (!blocks.length) return 100;
  let totalBase = 0;
  let totalDeviation = 0;

  blocks.forEach((b) => {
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