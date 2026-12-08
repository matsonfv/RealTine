import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTimelineWithGaps, sortBlocksByTime, timeToMinutes } from '../src/utils/helpers.js';

test('timeToMinutes parses clock values and configured numeric hours', () => {
  assert.equal(timeToMinutes('09:00'), 540);
  assert.equal(timeToMinutes('23:59'), 1439);
  assert.equal(timeToMinutes(6), 360);
  assert.equal(timeToMinutes(23), 1380);
  assert.equal(timeToMinutes('invalid'), 480);
});

test('timeline uses configured numeric start and end hours', () => {
  const timeline = buildTimelineWithGaps(
    [{ id: 'morning', planned_start: '09:00', planned_minutes: 30, actual_minutes: 0 }],
    6,
    23
  );

  assert.equal(timeline[0].start, '06:00');
  assert.equal(timeline[0].end, '09:00');
});

test('sortBlocksByTime orders by date and then start time without mutating input', () => {
  const blocks = [
    { id: 'later', date: '2026-12-09', planned_start: '07:00' },
    { id: 'evening', date: '2026-12-08', planned_start: '19:00' },
    { id: 'morning', date: '2026-12-08', planned_start: '08:00' },
  ];

  assert.deepEqual(
    sortBlocksByTime(blocks).map((block) => block.id),
    ['morning', 'evening', 'later']
  );
  assert.equal(blocks[0].id, 'later');
});
