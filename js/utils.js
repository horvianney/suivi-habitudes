import { CATEGORY_PALETTE } from './config.js';

export const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export const pad = n => String(n).padStart(2, '0');

export const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addD = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const todayKey = (now = new Date()) => dk(now);

export const dateFromKey = key => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function validDateKey(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const validCategoryName = value =>
  typeof value === 'string' &&
  value.trim() === value &&
  value.length > 0 &&
  value.length <= 40 &&
  !RESERVED_KEYS.has(value) &&
  !/[\u0000-\u001f\u007f]/.test(value);

export const categoryKey = value => value.normalize('NFKC').toLocaleLowerCase('fr-FR');

export const validEntityId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value);

export const validHexColor = value => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

export function uid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

export const dur = ms => {
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m} min`;
};

export const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

export const localInputDate = ms => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime())
    ? `${dk(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
    : '';
};

export const actDay = a => dk(new Date(a.start));

export function streak(h, now = new Date()) {
  if (!h || !h.days) return 0;
  let d = new Date(now);
  if (!h.days[dk(d)]) d = addD(d, -1);
  let n = 0;
  while (h.days[dk(d)]) {
    n++;
    d = addD(d, -1);
  }
  return n;
}

export function bestStreak(h) {
  if (!h || !h.days) return 0;
  const activeDates = Object.entries(h.days)
    .filter(([k, v]) => validDateKey(k) && Boolean(v))
    .map(([k]) => k)
    .sort();
  if (!activeDates.length) return 0;
  let max = 1;
  let current = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const prev = dateFromKey(activeDates[i - 1]);
    const expected = dk(addD(prev, 1));
    if (activeDates[i] === expected) {
      current++;
      if (current > max) max = current;
    } else if (activeDates[i] !== activeDates[i - 1]) {
      current = 1;
    }
  }
  return max;
}

export function runElapsedMs(run, now = Date.now()) {
  if (!run) return 0;
  if (typeof run.elapsedMs === 'number' && Number.isFinite(run.elapsedMs)) {
    if (run.paused) return Math.max(0, run.elapsedMs);
    const resumedAt = Number.isFinite(run.resumedAt) && run.resumedAt > 0 ? run.resumedAt : run.start;
    return Math.max(0, run.elapsedMs + Math.max(0, now - resumedAt));
  }
  return Math.max(0, now - run.start);
}

export function sumRange(acts, from, to) {
  const fromKey = dk(from);
  const toKey = dk(to);
  return acts
    .filter(a => {
      const d = actDay(a);
      return d >= fromKey && d <= toKey;
    })
    .reduce((sum, a) => sum + Math.max(0, a.end - a.start), 0);
}

export function getTrendBuckets(acts, statRange, now = new Date()) {
  const today = startOfDay(now);
  const rangeStart = addD(today, -(statRange - 1));
  const buckets = [];
  let sliceEnd = today;
  while (sliceEnd.getTime() >= rangeStart.getTime()) {
    let sliceStart = addD(sliceEnd, -6);
    if (sliceStart.getTime() < rangeStart.getTime()) {
      sliceStart = new Date(rangeStart);
    }
    buckets.unshift({
      start: sliceStart,
      end: sliceEnd,
      total: sumRange(acts, sliceStart, sliceEnd),
    });
    sliceEnd = addD(sliceStart, -1);
  }
  return buckets;
}

export function getCategoryColor(category, categoryColors = {}, categories = []) {
  if (categoryColors && validHexColor(categoryColors[category])) {
    return categoryColors[category];
  }
  const idx = categories.indexOf(category);
  if (idx >= 0) return CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
  let hash = 0;
  const key = categoryKey(String(category || ''));
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_PALETTE[hash % CATEGORY_PALETTE.length];
}

export function canNavigateCalendarMonth(calendarMonth, direction, now = new Date()) {
  const nextMonth = new Date(
    calendarMonth.getFullYear(),
    calendarMonth.getMonth() + (direction === -1 ? -1 : 1),
    1
  );
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (direction === -1 || nextMonth.getTime() <= currentMonth.getTime()) {
    return nextMonth;
  }
  return null;
}

export function computeManualActivityRange(dateKey, totalMinutes, now = Date.now()) {
  const durationMs = Math.max(1, Math.round(totalMinutes * 60000));
  const targetKey = validDateKey(dateKey) ? dateKey : todayKey(new Date(now));
  const dayStart = dateFromKey(targetKey).getTime();
  const dayEnd = dayStart + 86400000 - 1;
  const isToday = targetKey === todayKey(new Date(now));

  if (isToday) {
    if (now - durationMs >= dayStart) {
      return { start: now - durationMs, end: now };
    }
    return { start: dayStart, end: dayStart + durationMs };
  }

  const defaultEnd = dateFromKey(targetKey).getTime() + 18 * 3600000;
  if (defaultEnd - durationMs >= dayStart) {
    return { start: defaultEnd - durationMs, end: defaultEnd };
  }
  if (dayStart + durationMs <= dayEnd) {
    return { start: dayStart, end: dayStart + durationMs };
  }
  return { start: dayStart, end: dayStart + durationMs };
}

function csvCell(value) {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function activitiesToCsv(acts) {
  const header = ['id', 'date', 'start', 'end', 'duration_minutes', 'category', 'label'];
  const rows = acts
    .slice()
    .sort((a, b) => b.start - a.start)
    .map(a => {
      const startIso = new Date(a.start).toISOString();
      const endIso = new Date(a.end).toISOString();
      const minutes = Math.round(((a.end - a.start) / 60000) * 100) / 100;
      return [a.id, actDay(a), startIso, endIso, minutes, a.cat, a.label].map(csvCell).join(',');
    });
  return `\uFEFF${header.join(',')}\r\n${rows.join('\r\n')}`;
}
