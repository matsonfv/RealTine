// Gera UUID v4 valido para o PostgreSQL sem precisar de bibliotecas nativas extras
export function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

// Retorna a data local no formato YYYY-MM-DD (evita erro de fuso horario UTC)
export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Formata minutos inteiros em texto legivel (ex: 75 -> "1h 15m")
export function formatMinutes(totalMinutes = 0) {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

// Formata segundos em cronometro MM:SS ou HH:MM:SS
export function formatSecondsClock(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// Calcula o Indice de Realismo (0% a 100%) comparando planejado vs realizado
export function calculateRealismIndex(blocks = []) {
  if (!blocks.length) return 100;
  let totalPlanned = 0;
  let totalDeviation = 0;

  blocks.forEach((b) => {
    const planned = Number(b.planned_minutes) || 0;
    const actual = Number(b.actual_minutes) || 0;
    if (planned > 0 || actual > 0) {
      totalPlanned += Math.max(planned, actual);
      totalDeviation += Math.abs(actual - planned);
    }
  });

  if (totalPlanned === 0) return 100;
  const score = Math.round((1 - totalDeviation / totalPlanned) * 100);
  return Math.max(0, Math.min(100, score));
}