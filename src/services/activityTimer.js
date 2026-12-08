function getElapsedMilliseconds(timerStartedAt, now) {
  const startedAt = Date.parse(timerStartedAt || '');
  if (!Number.isFinite(startedAt)) {
    throw new Error('Horário de início inválido para o cronômetro.');
  }
  return Math.max(0, now - startedAt);
}

export function hasReachedPlannedDuration(block, now = Date.now()) {
  if (block.status !== 'running' || !block.timer_started_at) return false;
  const plannedMinutes = Number(block.planned_minutes) || 0;
  if (plannedMinutes <= 0) return false;
  const remainingMinutes = Math.max(
    0,
    plannedMinutes - (Number(block.actual_minutes) || 0)
  );
  return getElapsedMilliseconds(block.timer_started_at, now) >= remainingMinutes * 60000;
}

export function getTimerCompletion(block, now = Date.now()) {
  const elapsedMs = block.timer_started_at
    ? getElapsedMilliseconds(block.timer_started_at, now)
    : 0;
  const previousActual = Number(block.actual_minutes) || 0;
  const plannedMinutes = Number(block.planned_minutes) || 0;
  const remainingMinutes =
    plannedMinutes > 0 ? Math.max(0, plannedMinutes - previousActual) : Infinity;
  const reachedPlan = plannedMinutes > 0 && elapsedMs >= remainingMinutes * 60000;
  const addedMinutes = reachedPlan
    ? remainingMinutes
    : Math.min(remainingMinutes, Math.max(1, Math.round(elapsedMs / 60000)));

  return {
    addedMinutes,
    actualMinutes: previousActual + addedMinutes,
    reachedPlan,
  };
}
