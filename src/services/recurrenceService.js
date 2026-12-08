import { addDaysISO, diffDaysISO } from '../utils/helpers.js';

export const WEEKDAY_LABELS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function getWeekRangeISO(dateISO) {
  const [year, month, day] = String(dateISO).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const daysFromMonday = (date.getDay() + 6) % 7;
  const start = addDaysISO(dateISO, -daysFromMonday);
  return { start, end: addDaysISO(start, 6) };
}

export function getRecurrenceDates(rule, fromISO, throughISO) {
  const weekdays = new Set((rule.weekdays || []).map(Number));
  const start = rule.starts_on && rule.starts_on > fromISO ? rule.starts_on : fromISO;
  const end = rule.ends_on && rule.ends_on < throughISO ? rule.ends_on : throughISO;
  const days = diffDaysISO(start, end);

  if (!weekdays.size || days < 0) return [];

  return Array.from({ length: days + 1 }, (_, index) => addDaysISO(start, index)).filter((dateISO) => {
    const [year, month, day] = dateISO.split('-').map(Number);
    return weekdays.has(new Date(year, month - 1, day).getDay());
  });
}

export function buildRecurringBlock(rule, date, userId, id) {
  return {
    id,
    user_id: userId,
    title: rule.title,
    category: rule.category,
    category_color: rule.category_color,
    date,
    planned_start: rule.planned_start,
    planned_minutes: Number(rule.planned_minutes) || 0,
    actual_minutes: 0,
    status: 'planned',
    is_unplanned: false,
    execution_mode: rule.execution_mode === 'parallel' ? 'parallel' : 'focused',
    energy_level: null,
    mood_tag: null,
    deviation_reason: null,
    notes: rule.notes || '',
    timer_started_at: null,
    recurrence_id: rule.id,
    created_at: new Date().toISOString(),
  };
}
