import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validDateKey,
  validCategoryName,
  validEntityId,
  uid,
  dk,
  addD,
  streak,
  bestStreak,
  runElapsedMs,
  getTrendBuckets,
  getCategoryColor,
  canNavigateCalendarMonth,
  computeManualActivityRange,
  activitiesToCsv,
  actDay,
} from '../js/utils.js';

describe('utils', () => {
  it('validDateKey rejects impossible dates and accepts valid leap years', () => {
    assert.equal(validDateKey('2026-02-31'), false);
    assert.equal(validDateKey('2026-02-29'), false);
    assert.equal(validDateKey('2026-13-01'), false);
    assert.equal(validDateKey('2026-00-10'), false);
    assert.equal(validDateKey('2024-02-29'), true);
    assert.equal(validDateKey('2026-12-19'), true);
    assert.equal(validDateKey('not-a-date'), false);
  });

  it('validEntityId accepts legacy IDs and UUIDs while rejecting XSS payloads', () => {
    assert.equal(validEntityId('abc1234'), true);
    assert.equal(validEntityId('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(validEntityId('"><script>alert(1)</script>'), false);
    assert.equal(validEntityId(''), false);
    assert.equal(validEntityId('a b'), false);
  });

  it('uid generates unique valid IDs', () => {
    const ids = new Set(Array.from({ length: 50 }, () => uid()));
    assert.equal(ids.size, 50);
    for (const id of ids) {
      assert.equal(validEntityId(id), true);
    }
  });

  it('getTrendBuckets includes today & yesterday and sums to exact period total (30 & 90 days)', () => {
    const now = new Date('2026-12-19T15:00:00');
    const acts = [];
    for (let i = 0; i < 90; i++) {
      const day = addD(now, -i);
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0).getTime();
      acts.push({ id: `a${i}`, label: 'Test', cat: 'Code', start, end: start + 30 * 60000 });
    }

    for (const range of [30, 90]) {
      const buckets = getTrendBuckets(acts, range, now);
      const total = buckets.reduce((s, b) => s + b.total, 0);
      assert.equal(total, range * 30 * 60000, `Expected exact total for ${range} days`);
      assert.equal(dk(buckets[buckets.length - 1].end), '2026-12-19');
      assert.equal(dk(buckets[0].start), dk(addD(now, -(range - 1))));
    }
  });

  it('streak and bestStreak calculate current and record consecutive days', () => {
    const now = new Date('2026-12-19T12:00:00');
    const habit = {
      days: {
        '2026-12-01': 1,
        '2026-12-02': 1,
        '2026-12-03': 1,
        '2026-12-04': 1,
        '2026-12-17': 1,
        '2026-12-18': 1,
        '2026-12-19': 1,
      },
    };
    assert.equal(streak(habit, now), 3);
    assert.equal(bestStreak(habit), 4);
  });

  it('canNavigateCalendarMonth allows returning to current month and blocks future months', () => {
    const now = new Date(2026, 11, 19); // Dec 2026
    const nov = new Date(2026, 10, 1);
    const dec = new Date(2026, 11, 1);
    const prev = canNavigateCalendarMonth(dec, -1, now);
    assert.equal(prev.getMonth(), 10);
    const backToCurrent = canNavigateCalendarMonth(nov, 1, now);
    assert.notEqual(backToCurrent, null);
    assert.equal(backToCurrent.getMonth(), 11);
    const pastCurrent = canNavigateCalendarMonth(dec, 1, now);
    assert.equal(pastCurrent, null);
  });

  it('computeManualActivityRange keeps activity on target day even right after midnight', () => {
    const justAfterMidnight = new Date(2026, 11, 19, 0, 20, 0).getTime();
    const res = computeManualActivityRange('2026-12-19', 120, justAfterMidnight);
    assert.equal(actDay({ start: res.start }), '2026-12-19');
    assert.equal(res.end - res.start, 120 * 60000);
  });

  it('getCategoryColor returns deterministic color regardless of activity order', () => {
    const cats = ['Code', 'Apprentissage', 'Business'];
    const c1 = getCategoryColor('Business', {}, cats);
    const c2 = getCategoryColor('Business', {}, cats);
    assert.equal(c1, c2);
    assert.equal(getCategoryColor('Code', { Code: '#123456' }, cats), '#123456');
  });

  it('runElapsedMs supports legacy and paused timers', () => {
    assert.equal(runElapsedMs({ start: 1000 }, 6000), 5000);
    assert.equal(runElapsedMs({ start: 1000, paused: true, elapsedMs: 4200, resumedAt: 0 }, 99999), 4200);
    assert.equal(runElapsedMs({ start: 1000, paused: false, elapsedMs: 4000, resumedAt: 10000 }, 13000), 7000);
  });

  it('activitiesToCsv produces valid BOM-prefixed RFC 4180 CSV', () => {
    const csv = activitiesToCsv([
      { id: '1', label: 'Say "hi", world', cat: 'Code', start: 1700000000000, end: 1700003600000 },
    ]);
    assert.ok(csv.startsWith('\uFEFFid,date,start,end,duration_minutes,category,label'));
    assert.ok(csv.includes('"Say ""hi"", world"'));
    assert.ok(csv.includes(',60,Code,'));
  });

  it('activitiesToCsv neutralizes CSV formula injection prefixes and validCategoryName rejects prototype keys', () => {
    const csv = activitiesToCsv([
      { id: '1', label: '=cmd|"/C calc"!A0', cat: '+SUM(1,2)', start: 1700000000000, end: 1700003600000 },
      { id: '2', label: '@evil', cat: '-1+1', start: 1700000000000, end: 1700003600000 },
    ]);
    assert.ok(csv.includes("'=cmd|"));
    assert.ok(csv.includes("'+SUM(1,2)"));
    assert.ok(csv.includes("'@evil"));
    assert.ok(csv.includes("'-1+1"));

    assert.equal(validCategoryName('__proto__'), false);
    assert.equal(validCategoryName('constructor'), false);
    assert.equal(validCategoryName('prototype'), false);
    assert.equal(validCategoryName('Code'), true);
  });
});
