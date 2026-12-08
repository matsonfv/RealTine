import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecurrenceDates, getWeekRangeISO } from '../src/services/recurrenceService.js';

test('getWeekRangeISO returns Monday through Sunday for dates across a month boundary', () => {
  assert.deepEqual(getWeekRangeISO('2026-12-01'), {
    start: '2026-11-30',
    end: '2026-12-06',
  });
});

test('getRecurrenceDates selects only configured weekdays within the rule date range', () => {
  assert.deepEqual(
    getRecurrenceDates(
      { weekdays: [1, 3, 5], starts_on: '2026-12-01', ends_on: '2026-12-10' },
      '2026-12-01',
      '2026-12-12'
    ),
    ['2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09']
  );
});
