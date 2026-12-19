import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../js/schema.js';
import {
  advancePomodoroState,
  skipPomodoroPhase,
  syncPomodoroDaily,
  pomodoroRemaining,
} from '../js/pomodoro.js';

describe('pomodoro', () => {
  it('advances focus -> shortBreak and longBreak on Nth session with auto-log', () => {
    const state = defaultState();
    state.pomodoro.longBreakEvery = 2;
    state.pomodoro.autoLog = true;
    state.pomodoro.autoLogCategory = 'Code';

    const r1 = advancePomodoroState(state, 10000000);
    assert.equal(r1.nextPhase, 'shortBreak');
    assert.equal(state.pomodoro.completedSessions, 1);
    assert.equal(state.pomodoro.dailySessions, 1);
    assert.equal(state.acts.length, 1);
    assert.equal(state.acts[0].cat, 'Code');

    // Break -> focus
    const r2 = advancePomodoroState(state, 10300000);
    assert.equal(r2.nextPhase, 'focus');
    assert.equal(r2.loggedActivity, null);

    // 2nd focus -> longBreak
    const r3 = advancePomodoroState(state, 11800000);
    assert.equal(r3.nextPhase, 'longBreak');
    assert.equal(state.pomodoro.completedSessions, 2);
  });

  it('skipPomodoroPhase respects longBreakEvery', () => {
    const state = defaultState();
    state.pomodoro.longBreakEvery = 4;
    state.pomodoro.completedSessions = 3;
    state.pomodoro.phase = 'focus';
    const next = skipPomodoroPhase(state.pomodoro);
    assert.equal(next, 'longBreak');
  });

  it('syncPomodoroDaily resets dailySessions on a new date', () => {
    const state = defaultState();
    state.pomodoro.dailyDate = '2026-12-18';
    state.pomodoro.dailySessions = 5;
    const changed = syncPomodoroDaily(state.pomodoro, '2026-12-19');
    assert.equal(changed, true);
    assert.equal(state.pomodoro.dailySessions, 0);
    assert.equal(state.pomodoro.dailyDate, '2026-12-19');
  });

  it('pomodoroRemaining clamps cleanly between 0 and remainingMs', () => {
    const pomo = { running: true, remainingMs: 60000, startedAt: 10000 };
    assert.equal(pomodoroRemaining(pomo, 25000), 45000);
    assert.equal(pomodoroRemaining(pomo, 999999), 0);
  });
});
