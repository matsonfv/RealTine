import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTimerCompletion,
  hasReachedPlannedDuration,
} from '../src/services/activityTimer.js';

test('auto-completion caps elapsed time at the planned duration', () => {
  const startedAt = '2026-12-08T10:00:00.000Z';
  const block = {
    status: 'running',
    timer_started_at: startedAt,
    planned_minutes: 30,
    actual_minutes: 0,
  };

  assert.equal(hasReachedPlannedDuration(block, Date.parse(startedAt) + 35 * 60000), true);
  assert.deepEqual(getTimerCompletion(block, Date.parse(startedAt) + 35 * 60000), {
    addedMinutes: 30,
    actualMinutes: 30,
    reachedPlan: true,
  });
});

test('manual stop records elapsed time without exceeding the remaining planned time', () => {
  const startedAt = '2026-12-08T10:00:00.000Z';
  const block = {
    status: 'running',
    timer_started_at: startedAt,
    planned_minutes: 45,
    actual_minutes: 20,
  };

  assert.deepEqual(getTimerCompletion(block, Date.parse(startedAt) + 10 * 60000), {
    addedMinutes: 10,
    actualMinutes: 30,
    reachedPlan: false,
  });
  assert.equal(
    getTimerCompletion(block, Date.parse(startedAt) + 40 * 60000).actualMinutes,
    45
  );
});
