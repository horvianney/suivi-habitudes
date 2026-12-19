import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateData, migrateLegacyCategories } from '../js/schema.js';
import { LEGACY_DEFAULT_CATS, DEFAULT_CATS } from '../js/config.js';

describe('schema', () => {
  it('rejects XSS IDs in imported JSON habits and activities', () => {
    const res = validateData({
      categories: ['Code'],
      habits: [{ id: '"><img src=x onerror=alert(1)>', name: 'Read', days: {} }],
      acts: [{ id: 'ok1', label: 'Work', cat: 'Code', start: 1000, end: 2000 }],
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.includes('invalid_habit'));
  });

  it('rejects empty habit names and impossible note dates', () => {
    const res = validateData({
      categories: ['Code'],
      habits: [{ id: 'h1', name: '   ', days: {} }],
      acts: [],
      notes: { '2026-02-31': 'impossible' },
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.includes('invalid_habit'));
    assert.ok(res.errors.includes('invalid_note'));
  });

  it('imports legacy v1 JSON cleanly and strips orphan habit goals', () => {
    const res = validateData({
      categories: ['Code', 'Business'],
      habits: [{ id: 'h1', name: 'Sport', days: { '2026-12-18': 1 }, goal: 5 }],
      acts: [{ id: 'a1', label: 'Coding', cat: 'Code', start: 1000, end: 3601000 }],
      goals: { habits: { h1: 5, orphan: 3 }, cats: { Code: 120 } },
    });
    assert.equal(res.ok, true);
    assert.equal(res.value.goals.habits.h1, 5);
    assert.equal(res.value.goals.habits.orphan, undefined);
    assert.equal(res.value.goals.cats.Code, 120);
    assert.deepEqual(res.value.notes, {});
  });

  it('migrateLegacyCategories preserves user goals on removed legacy categories', () => {
    const stateWithGoal = {
      categories: LEGACY_DEFAULT_CATS.slice(),
      goals: { habits: {}, cats: { Sport: 180 } },
      pomodoro: { autoLogCategory: 'Code' },
    };
    const migrated1 = migrateLegacyCategories(stateWithGoal, LEGACY_DEFAULT_CATS);
    assert.equal(migrated1, false);
    assert.equal(stateWithGoal.categories.includes('Sport'), true);

    const stateNoGoal = {
      categories: LEGACY_DEFAULT_CATS.slice(),
      goals: { habits: {}, cats: { Code: 60 } },
      pomodoro: { autoLogCategory: 'Sport' },
    };
    const migrated2 = migrateLegacyCategories(stateNoGoal, LEGACY_DEFAULT_CATS);
    assert.equal(migrated2, true);
    assert.deepEqual(stateNoGoal.categories, DEFAULT_CATS);
    assert.equal(stateNoGoal.pomodoro.autoLogCategory, 'Code');
  });
});
