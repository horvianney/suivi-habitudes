import { DEFAULT_CATS, LEGACY_DEFAULT_CATS, NOTE_MAX_LENGTH } from './config.js';
import {
  isPlainObject,
  validDateKey,
  validCategoryName,
  categoryKey,
  validEntityId,
  validHexColor,
  todayKey,
} from './utils.js';

export const defaultPomodoro = (today = todayKey()) => ({
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  completedSessions: 0,
  dailySessions: 0,
  dailyDate: today,
  phase: 'focus',
  remainingMs: 25 * 60000,
  running: false,
  startedAt: 0,
  autoLog: true,
  autoLogCategory: DEFAULT_CATS[0],
  soundEnabled: true,
  notifyEnabled: false,
});

export const defaultDeleted = () => ({ habits: {}, acts: {}, notes: {} });

export const defaultState = () => ({
  categories: DEFAULT_CATS.slice(),
  categoryColors: Object.create(null),
  habits: [],
  acts: [],
  run: null,
  goals: { habits: {}, cats: Object.create(null) },
  notes: {},
  pomodoro: defaultPomodoro(),
  deleted: defaultDeleted(),
  updatedAt: 0,
});

function validateTombstoneMap(raw, keyValidator) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  Object.entries(raw).forEach(([key, ts]) => {
    if (keyValidator(key) && Number.isFinite(ts) && ts >= 0) {
      out[key] = ts;
    }
  });
  return out;
}

export function validateData(value) {
  const errors = [];
  if (!isPlainObject(value)) {
    return { ok: false, errors: ['root_not_object'], value: null };
  }
  if (!Array.isArray(value.habits) || !Array.isArray(value.acts)) {
    errors.push('missing_lists');
  }

  const sourceCategories = value.categories === undefined ? DEFAULT_CATS : value.categories;
  const categories = [];
  const categoryKeys = new Set();
  if (!Array.isArray(sourceCategories)) {
    errors.push('invalid_categories');
  } else {
    sourceCategories.forEach(category => {
      if (!validCategoryName(category)) {
        errors.push('invalid_category_name');
        return;
      }
      const key = categoryKey(category);
      if (categoryKeys.has(key)) {
        errors.push('duplicate_category');
        return;
      }
      categoryKeys.add(key);
      categories.push(category);
    });
  }
  if (!categories.length) errors.push('empty_categories');

  const categoryColors = Object.create(null);
  if (value.categoryColors !== undefined) {
    if (!isPlainObject(value.categoryColors)) {
      errors.push('invalid_category_colors');
    } else {
      Object.entries(value.categoryColors).forEach(([cat, hex]) => {
        if (validCategoryName(cat) && validHexColor(hex)) {
          categoryColors[cat] = hex.toLowerCase();
        }
      });
    }
  }

  const habitIdSet = new Set();
  const habits = (Array.isArray(value.habits) ? value.habits : [])
    .filter(h => {
      if (
        !isPlainObject(h) ||
        !validEntityId(h.id) ||
        typeof h.name !== 'string' ||
        h.name.trim().length === 0 ||
        !isPlainObject(h.days)
      ) {
        errors.push('invalid_habit');
        return false;
      }
      if (habitIdSet.has(h.id)) {
        errors.push('duplicate_habit_id');
        return false;
      }
      if (
        Object.keys(h.days).some(
          k => !validDateKey(k) || !['number', 'boolean'].includes(typeof h.days[k])
        )
      ) {
        errors.push('invalid_habit_date');
      }
      habitIdSet.add(h.id);
      return true;
    })
    .map(h => ({
      id: h.id,
      name: h.name.trim().slice(0, 200),
      days: Object.fromEntries(
        Object.entries(h.days)
          .filter(([k, v]) => validDateKey(k) && (typeof v === 'number' || typeof v === 'boolean'))
          .map(([k, v]) => [k, v ? 1 : 0])
      ),
      goal: Number.isFinite(h.goal) && h.goal >= 1 && h.goal <= 7 ? Math.round(h.goal) : 7,
      archived: Boolean(h.archived),
      updatedAt: Number.isFinite(h.updatedAt) && h.updatedAt >= 0 ? h.updatedAt : 0,
    }));

  const actIdSet = new Set();
  const acts = (Array.isArray(value.acts) ? value.acts : [])
    .filter(a => {
      if (
        !isPlainObject(a) ||
        !validEntityId(a.id) ||
        typeof a.label !== 'string' ||
        !validCategoryName(a.cat) ||
        !Number.isFinite(a.start) ||
        !Number.isFinite(a.end) ||
        a.end < a.start
      ) {
        errors.push('invalid_activity');
        return false;
      }
      if (actIdSet.has(a.id)) {
        errors.push('duplicate_activity_id');
        return false;
      }
      actIdSet.add(a.id);
      return true;
    })
    .map(a => ({
      id: a.id,
      label: a.label.slice(0, 200),
      cat: a.cat,
      start: a.start,
      end: a.end,
      updatedAt: Number.isFinite(a.updatedAt) && a.updatedAt >= 0 ? a.updatedAt : 0,
    }));

  let run = null;
  if (value.run !== null && value.run !== undefined) {
    if (
      isPlainObject(value.run) &&
      typeof value.run.label === 'string' &&
      validCategoryName(value.run.cat) &&
      Number.isFinite(value.run.start)
    ) {
      run = {
        label: value.run.label.slice(0, 200),
        cat: value.run.cat,
        start: value.run.start,
      };
      if (typeof value.run.paused === 'boolean') run.paused = value.run.paused;
      if (Number.isFinite(value.run.elapsedMs) && value.run.elapsedMs >= 0) {
        run.elapsedMs = value.run.elapsedMs;
      }
      if (Number.isFinite(value.run.resumedAt) && value.run.resumedAt >= 0) {
        run.resumedAt = value.run.resumedAt;
      }
    } else {
      errors.push('invalid_run');
    }
  }

  const rawGoals = isPlainObject(value.goals) ? value.goals : { habits: {}, cats: {} };
  const habitGoals = {};
  if (isPlainObject(rawGoals.habits)) {
    Object.entries(rawGoals.habits).forEach(([id, goal]) => {
      if (habitIdSet.has(id) && Number.isFinite(goal) && goal >= 1 && goal <= 7) {
        habitGoals[id] = Math.round(goal);
      }
    });
  }
  const catGoals = Object.create(null);
  if (isPlainObject(rawGoals.cats)) {
    Object.entries(rawGoals.cats).forEach(([key, goal]) => {
      if (categories.includes(key) && Number.isFinite(goal) && goal >= 0) {
        catGoals[key] = Math.round(goal);
      }
    });
  }

  const notes = {};
  if (value.notes === undefined) {
    // Legacy backup without notes defaults to empty object
  } else if (!isPlainObject(value.notes)) {
    errors.push('invalid_notes');
  } else {
    Object.entries(value.notes).forEach(([day, text]) => {
      if (!validDateKey(day) || typeof text !== 'string' || text.length > NOTE_MAX_LENGTH) {
        errors.push('invalid_note');
        return;
      }
      if (text) notes[day] = text;
    });
  }

  const basePomo = defaultPomodoro();
  const sourcePomo = value.pomodoro === undefined ? basePomo : value.pomodoro;
  let pomodoro = basePomo;
  if (!isPlainObject(sourcePomo)) {
    errors.push('invalid_pomodoro');
  } else {
    const candidate = { ...basePomo, ...sourcePomo };
    const validPhase = ['focus', 'shortBreak', 'longBreak'].includes(candidate.phase);
    const validDailyDate =
      candidate.dailyDate === undefined || validDateKey(candidate.dailyDate);
    if (
      !Number.isInteger(candidate.focusMinutes) ||
      candidate.focusMinutes < 1 ||
      candidate.focusMinutes > 120 ||
      !Number.isInteger(candidate.shortBreakMinutes) ||
      candidate.shortBreakMinutes < 1 ||
      candidate.shortBreakMinutes > 60 ||
      !Number.isInteger(candidate.longBreakMinutes) ||
      candidate.longBreakMinutes < 1 ||
      candidate.longBreakMinutes > 120 ||
      !Number.isInteger(candidate.longBreakEvery) ||
      candidate.longBreakEvery < 2 ||
      candidate.longBreakEvery > 10 ||
      !Number.isInteger(candidate.completedSessions) ||
      candidate.completedSessions < 0 ||
      candidate.completedSessions > 1000000 ||
      !Number.isInteger(candidate.dailySessions) ||
      candidate.dailySessions < 0 ||
      candidate.dailySessions > 1000000 ||
      !validDailyDate ||
      !validPhase ||
      !Number.isFinite(candidate.remainingMs) ||
      candidate.remainingMs < 0 ||
      candidate.remainingMs > 120 * 60000 ||
      typeof candidate.running !== 'boolean' ||
      !Number.isFinite(candidate.startedAt) ||
      candidate.startedAt < 0 ||
      (candidate.running && candidate.startedAt === 0)
    ) {
      errors.push('invalid_pomodoro');
    } else {
      const autoLogCategory = validCategoryName(candidate.autoLogCategory) && categories.includes(candidate.autoLogCategory)
        ? candidate.autoLogCategory
        : (categories[0] || DEFAULT_CATS[0]);
      pomodoro = {
        focusMinutes: candidate.focusMinutes,
        shortBreakMinutes: candidate.shortBreakMinutes,
        longBreakMinutes: candidate.longBreakMinutes,
        longBreakEvery: candidate.longBreakEvery,
        completedSessions: candidate.completedSessions,
        dailySessions: candidate.dailySessions,
        dailyDate: validDateKey(candidate.dailyDate) ? candidate.dailyDate : todayKey(),
        phase: candidate.phase,
        remainingMs: candidate.remainingMs,
        running: candidate.running,
        startedAt: candidate.startedAt,
        autoLog: typeof candidate.autoLog === 'boolean' ? candidate.autoLog : true,
        autoLogCategory,
        soundEnabled: typeof candidate.soundEnabled === 'boolean' ? candidate.soundEnabled : true,
        notifyEnabled: typeof candidate.notifyEnabled === 'boolean' ? candidate.notifyEnabled : false,
      };
    }
  }

  const deletedRaw = isPlainObject(value.deleted) ? value.deleted : {};
  const deleted = {
    habits: validateTombstoneMap(deletedRaw.habits, validEntityId),
    acts: validateTombstoneMap(deletedRaw.acts, validEntityId),
    notes: validateTombstoneMap(deletedRaw.notes, validDateKey),
  };

  const updatedAt = Number.isFinite(value.updatedAt) && value.updatedAt >= 0 ? value.updatedAt : 0;

  return {
    ok: errors.length === 0,
    errors,
    value: {
      categories,
      categoryColors,
      habits,
      acts,
      run,
      goals: { habits: habitGoals, cats: catGoals },
      notes,
      pomodoro,
      deleted,
      updatedAt,
    },
  };
}

export function migrateLegacyCategories(state, rawCategories) {
  if (
    !Array.isArray(rawCategories) ||
    rawCategories.length !== LEGACY_DEFAULT_CATS.length ||
    !rawCategories.every((cat, i) => cat === LEGACY_DEFAULT_CATS[i])
  ) {
    return false;
  }
  const removed = LEGACY_DEFAULT_CATS.slice(DEFAULT_CATS.length);
  const hasGoalOnRemoved = removed.some(cat => state.goals && state.goals.cats && state.goals.cats[cat] > 0);
  if (hasGoalOnRemoved) {
    return false;
  }
  state.categories = DEFAULT_CATS.slice();
  if (state.goals && state.goals.cats) {
    removed.forEach(cat => { delete state.goals.cats[cat]; });
  }
  if (state.pomodoro && !state.categories.includes(state.pomodoro.autoLogCategory)) {
    state.pomodoro.autoLogCategory = state.categories[0];
  }
  return true;
}
