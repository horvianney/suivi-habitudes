import {
  TAB_KEY,
  THEME_KEY,
  VALID_TABS,
  TAB_SHORTCUTS,
  SHORTCUT_TABS,
  NOTE_MAX_LENGTH,
  APP_VERSION,
} from './config.js';
import { t, setLang, getLocale, detectLang } from './i18n.js';
import {
  uid,
  esc,
  clock,
  todayKey,
  dateFromKey,
  validDateKey,
  validCategoryName,
  categoryKey,
  validHexColor,
  runElapsedMs,
  canNavigateCalendarMonth,
  computeManualActivityRange,
  activitiesToCsv,
} from './utils.js';
import { validateData } from './schema.js';
import {
  safeGet,
  safeSet,
  loadStateFromLocal,
  hydrateFromIndexedDB,
  saveStateToLocal,
  restoreBackupFromLocal,
  clearAllLocalData,
} from './storage.js';
import {
  pomodoroDuration,
  pomodoroRemaining,
  formatPomodoroTime,
  syncPomodoroDaily,
  skipPomodoroPhase,
  advancePomodoroState,
  playChime,
  notifyPhaseComplete,
  updateDocumentTitle,
} from './pomodoro.js';
import {
  getSession,
  onAuthStateChange,
  signOut as cloudSignOut,
  deleteAccount as cloudDeleteAccount,
  syncWithCloud,
} from './neon-sync.js';
import { openConfirmModal, openReportModal, showToast } from './ui-feedback.js';
import { registerAppServiceWorker } from './sw-update.js';
import { vToday } from './views/today.js';
import { vHabits } from './views/habits.js';
import { vPomodoro } from './views/pomodoro.js';
import { vStats, vActivityHistory } from './views/stats.js';
import { vSettings } from './views/settings.js';
import { vInsights } from './views/insights.js';

const $ = id => document.getElementById(id);

function getSessionStorage() {
  try { return globalThis.sessionStorage ?? null; } catch { return null; }
}
function getLocalStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function initialTab() {
  const hashTab = (location.hash || '').replace(/^#/, '');
  if (VALID_TABS.includes(hashTab)) return hashTab;
  const saved = safeGet(getSessionStorage(), TAB_KEY);
  return VALID_TABS.includes(saved) ? saved : 'today';
}

function initialTheme() {
  const saved = safeGet(getLocalStorage(), THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

const loaded = loadStateFromLocal();
let S = loaded.state;

const nowDate = new Date();
const UI = {
  tab: initialTab(),
  theme: initialTheme(),
  statRange: 30,
  storageError: loaded.storageError,
  noteDay: todayKey(nowDate),
  calendarMonth: new Date(nowDate.getFullYear(), nowDate.getMonth(), 1),
  calendarOpen: false,
  notesListOpen: false,
  notesSearch: '',
  historyLimit: 20,
  historySearch: '',
  historyCategory: '',
  editingActivityId: null,
  editingActivityCategory: S.categories[0],
  activityEditError: '',
  activityCategory: S.categories[0],
  activityDraft: { label: '', hours: '', minutes: '', date: todayKey(nowDate) },
  goalCategory: S.categories[0],
  openDropdownId: '',
  categoryDropdownAdding: false,
  categoryDropdownDraft: '',
  categoryDropdownError: '',
  pomodoroSettingsError: '',
  categoryError: '',
  categoryDraft: '',
  editingCategoryName: '',
  editingCategoryDraft: '',
  editingHabitId: null,
  editingHabitDraft: '',
  habitGridRange: 14,
  showArchivedHabits: false,
  focusTarget: '',
};

const auth = {
  session: null,
  syncing: false,
  syncStatus: 'idle',
  lastSyncAt: 0,
};

let noteSaveTimer = null;
let syncTimer = null;
let installPrompt = null;
let appStatusKey = '';
let appStatusShowInstall = false;

function ctx() {
  return { S, UI, auth };
}

function applyTheme(theme) {
  UI.theme = theme === 'light' || theme === 'dark' ? theme : 'system';
  if (UI.theme === 'system') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = UI.theme;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = UI.theme === 'dark' || (UI.theme === 'system' && prefersDark);
    meta.content = isDark ? '#0a0a0f' : '#f4f2ff';
  }
}

function updateCategorySelections() {
  const first = S.categories[0];
  if (!S.categories.includes(UI.activityCategory)) UI.activityCategory = first;
  if (!S.categories.includes(UI.goalCategory)) UI.goalCategory = first;
  if (!S.categories.includes(UI.editingActivityCategory)) UI.editingActivityCategory = first;
  if (S.pomodoro && !S.categories.includes(S.pomodoro.autoLogCategory)) {
    S.pomodoro.autoLogCategory = first;
  }
}

function closeDropdownState() {
  UI.openDropdownId = '';
  UI.categoryDropdownAdding = false;
  UI.categoryDropdownDraft = '';
  UI.categoryDropdownError = '';
}

function persistMutation() {
  S.updatedAt = Date.now();
  const res = saveStateToLocal(S);
  UI.storageError = res.ok ? '' : res.errorKey;
  renderStorageAlert();
  scheduleCloudSync();
}

function scheduleCloudSync() {
  if (!auth.session || auth.syncing) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void runCloudSync(false);
  }, 1500);
}

async function runCloudSync(manual = false) {
  if (!auth.session || auth.syncing) return;
  auth.syncing = true;
  if (UI.tab === 'settings') render();
  const result = await syncWithCloud(S);
  auth.syncing = false;
  auth.syncStatus = result.status;
  if (result.status === 'ok') {
    S = result.mergedState;
    auth.lastSyncAt = result.syncedAt || Date.now();
    updateCategorySelections();
    const res = saveStateToLocal(S);
    UI.storageError = res.ok ? '' : res.errorKey;
    if (manual) showToast(t('settings.syncOk', { time: new Date(auth.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }), { type: 'ok' });
  } else if (manual) {
    const key = result.status === 'offline'
      ? 'settings.syncOffline'
      : result.status === 'schema_missing'
        ? 'settings.syncSchemaMissing'
        : 'settings.syncError';
    showToast(t(key), { type: 'error' });
  }
  render();
}

function renderStorageAlert() {
  const alertEl = $('storageAlert');
  if (!alertEl) return;
  if (UI.storageError) {
    alertEl.textContent = t(UI.storageError);
    alertEl.hidden = false;
  } else {
    alertEl.textContent = '';
    alertEl.hidden = true;
  }
}

function renderShellCopy() {
  document.documentElement.lang = document.documentElement.lang || 'fr';
  const map = {
    pageKicker: 'app.kicker',
    brandSub: 'app.brandSub',
    menuLabel: 'app.menuLabel',
    footerTitle: 'app.footerTitle',
    footerSub: 'app.footerSub',
    homeLink: 'app.homeLink',
    reportLink: 'app.reportIssue',
    skipLink: 'app.skipToContent',
  };
  Object.entries(map).forEach(([id, key]) => {
    const el = $(id);
    if (el) el.textContent = t(key);
  });
  const nav = $('nav');
  if (nav) nav.setAttribute('aria-label', t('app.navAria'));
  const insights = $('insights');
  if (insights) insights.setAttribute('aria-label', t('app.insightsAria'));
}

function updateAppStatus(key, showInstall) {
  appStatusKey = key;
  appStatusShowInstall = Boolean(showInstall && installPrompt);
  const el = $('appStatus');
  if (!el) return;
  el.dataset.installAvailable = String(appStatusShowInstall);
  el.replaceChildren();
  if (!key) {
    el.hidden = true;
    return;
  }
  const span = document.createElement('span');
  span.textContent = t(key);
  el.appendChild(span);
  if (appStatusShowInstall && installPrompt) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = t('status.installBtn');
    btn.addEventListener('click', async () => {
      installPrompt.prompt();
      const result = await installPrompt.userChoice;
      installPrompt = null;
      updateAppStatus(result.outcome === 'accepted' ? 'status.installed' : 'status.installCancelled', false);
    }, { once: true });
    el.appendChild(btn);
  }
  el.hidden = false;
}

function render() {
  syncPomodoroDaily(S.pomodoro, todayKey());
  updateCategorySelections();
  renderShellCopy();
  renderStorageAlert();
  if (appStatusKey) updateAppStatus(appStatusKey, appStatusShowInstall);

  const locale = getLocale();
  const rawDate = new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const titles = {
    today: rawDate.charAt(0).toUpperCase() + rawDate.slice(1),
    habits: t('nav.habits'),
    pomodoro: t('nav.pomodoro'),
    settings: t('nav.settings'),
    stats: t('nav.stats'),
  };
  $('ttl').textContent = titles[UI.tab];

  const c = ctx();
  $('v').innerHTML =
    UI.tab === 'today' ? vToday(c)
      : UI.tab === 'habits' ? vHabits(c)
        : UI.tab === 'pomodoro' ? vPomodoro(c)
          : UI.tab === 'settings' ? vSettings(c)
            : vStats(c);

  const icons = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h.01M12 14h.01M16 14h.01"/></svg>',
    habits: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="m8 12 2.5 2.5L16 9M9 2.5v3M15 2.5v3"/></svg>',
    pomodoro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l3 2M9 2h6M18.5 5.5l1.5 1.5"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/></svg>',
  };

  $('nav').innerHTML = [
    ['today', t('nav.today')],
    ['habits', t('nav.habits')],
    ['pomodoro', t('nav.pomodoro')],
    ['settings', t('nav.settings')],
  ]
    .map(
      ([k, label]) =>
        `<button type="button" data-a="tab" data-id="${k}" class="${k === UI.tab ? 'on' : ''}" aria-current="${k === UI.tab ? 'page' : 'false'}" aria-keyshortcuts="${TAB_SHORTCUTS[k]}" title="${esc(label)} (${TAB_SHORTCUTS[k]})">${icons[k]}<span>${esc(label)}</span>${k === UI.tab ? '<i class="nav-indicator" aria-hidden="true"></i>' : ''}</button>`
    )
    .join('');

  $('insights').innerHTML = vInsights(c);
  updateDocumentTitle(S.pomodoro, t('app.title'), t);

  if (UI.focusTarget) {
    const focusEl = $(UI.focusTarget);
    if (focusEl) focusEl.focus();
    UI.focusTarget = '';
  }
}

function setActiveTab(nextTab) {
  if (!VALID_TABS.includes(nextTab)) return false;
  UI.tab = nextTab;
  safeSet(getSessionStorage(), TAB_KEY, nextTab);
  UI.editingActivityId = null;
  UI.activityEditError = '';
  UI.editingHabitId = null;
  UI.editingCategoryName = '';
  UI.calendarOpen = false;
  closeDropdownState();
  return true;
}

function flushPendingNote() {
  if (noteSaveTimer) {
    clearTimeout(noteSaveTimer);
    noteSaveTimer = null;
    persistMutation();
  }
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function handleAdvancePomodoro() {
  const { nextPhase, loggedActivity } = advancePomodoroState(S);
  persistMutation();
  if (S.pomodoro.soundEnabled) playChime();
  if (S.pomodoro.notifyEnabled) notifyPhaseComplete(nextPhase, t);
  showToast(
    loggedActivity
      ? t('pomo.loggedToast', { cat: loggedActivity.cat })
      : t('pomo.doneToast', { next: t(`pomo.${nextPhase}`) }),
    { type: 'ok' }
  );
  render();
}

function updateClocks() {
  const el = $('el');
  if (el && S.run) {
    el.textContent = clock(runElapsedMs(S.run));
  }
  const p = S.pomodoro;
  if (p.running) {
    const remaining = pomodoroRemaining(p);
    if (remaining <= 0) {
      handleAdvancePomodoro();
      return;
    }
    const timer = $('pomodoroTimer');
    if (timer) timer.textContent = formatPomodoroTime(remaining);
    const ring = $('pomodoroRing');
    if (ring) {
      const pct = Math.max(0, Math.min(100, (1 - remaining / Math.max(pomodoroDuration(p, p.phase), 1)) * 100));
      ring.style.setProperty('--progress', `${pct}%`);
    }
    updateDocumentTitle(p, t('app.title'), t);
  }
}

function renameCategoryEverywhere(oldName, newName) {
  const idx = S.categories.indexOf(oldName);
  if (idx < 0) return;
  S.categories[idx] = newName;
  S.acts.forEach(a => {
    if (a.cat === oldName) {
      a.cat = newName;
      a.updatedAt = Date.now();
    }
  });
  if (S.run && S.run.cat === oldName) S.run.cat = newName;
  if (S.goals.cats[oldName] !== undefined) {
    S.goals.cats[newName] = S.goals.cats[oldName];
    delete S.goals.cats[oldName];
  }
  if (S.categoryColors[oldName]) {
    S.categoryColors[newName] = S.categoryColors[oldName];
    delete S.categoryColors[oldName];
  }
  if (S.pomodoro.autoLogCategory === oldName) S.pomodoro.autoLogCategory = newName;
  if (UI.activityCategory === oldName) UI.activityCategory = newName;
  if (UI.goalCategory === oldName) UI.goalCategory = newName;
  if (UI.editingActivityCategory === oldName) UI.editingActivityCategory = newName;
  if (UI.historyCategory === oldName) UI.historyCategory = newName;
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]');
  if (!b) {
    if (UI.calendarOpen && !e.target.closest('.note-date-field')) {
      UI.calendarOpen = false;
      const picker = $('noteCalendar');
      const toggle = $('noteDateToggle');
      if (picker) picker.remove();
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
    if (UI.openDropdownId && !e.target.closest('.category-dropdown')) {
      const prevId = UI.openDropdownId;
      closeDropdownState();
      const menu = $(`menu-${prevId}`);
      const toggle = $(`dropdown-${prevId}`);
      if (menu) menu.hidden = true;
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      // If it was mid-add, re-render dropdown cleanly next time
      render();
    }
    return;
  }

  const a = b.dataset.a;
  const id = b.dataset.id;
  const today = todayKey();
  if (UI.openDropdownId && !b.closest('.category-dropdown')) {
    closeDropdownState();
  }

  let mutated = false;
  let shouldRender = true;

  switch (a) {
    case 'tab':
      setActiveTab(id);
      break;
    case 'settheme':
      applyTheme(id);
      safeSet(getLocalStorage(), THEME_KEY, UI.theme);
      break;
    case 'setlang':
      setLang(id);
      break;
    case 'pomoStart': {
      const p = S.pomodoro;
      if (p.remainingMs <= 0) p.remainingMs = pomodoroDuration(p, p.phase);
      p.running = true;
      p.startedAt = Date.now();
      mutated = true;
      break;
    }
    case 'pomoPause': {
      const p = S.pomodoro;
      p.remainingMs = pomodoroRemaining(p);
      p.running = false;
      p.startedAt = 0;
      mutated = true;
      break;
    }
    case 'pomoReset': {
      const p = S.pomodoro;
      p.running = false;
      p.startedAt = 0;
      p.remainingMs = pomodoroDuration(p, p.phase);
      mutated = true;
      break;
    }
    case 'pomoSkip':
      skipPomodoroPhase(S.pomodoro);
      mutated = true;
      break;
    case 'pomoPhase':
      if (['focus', 'shortBreak', 'longBreak'].includes(id)) {
        const p = S.pomodoro;
        p.phase = id;
        p.running = false;
        p.startedAt = 0;
        p.remainingMs = pomodoroDuration(p, p.phase);
        mutated = true;
      }
      break;
    case 'pomoResetDay':
      S.pomodoro.dailySessions = 0;
      S.pomodoro.dailyDate = today;
      mutated = true;
      break;
    case 'pomoToggleOpt': {
      const checked = Boolean(b.checked);
      if (id === 'notifyEnabled' && checked) {
        if (typeof Notification === 'undefined') {
          showToast(t('pomo.notifyDenied'), { type: 'error' });
          S.pomodoro.notifyEnabled = false;
        } else if (Notification.permission === 'granted') {
          S.pomodoro.notifyEnabled = true;
        } else if (Notification.permission === 'denied') {
          showToast(t('pomo.notifyDenied'), { type: 'error' });
          S.pomodoro.notifyEnabled = false;
        } else {
          const perm = await Notification.requestPermission();
          S.pomodoro.notifyEnabled = perm === 'granted';
          if (perm !== 'granted') showToast(t('pomo.notifyDenied'), { type: 'error' });
        }
        mutated = true;
      } else if (id === 'autoLog' || id === 'soundEnabled' || id === 'notifyEnabled') {
        S.pomodoro[id] = checked;
        mutated = true;
      }
      break;
    }
    case 'savePomoSettings': {
      const fields = [$('pomoFocus'), $('pomoShort'), $('pomoLong'), $('pomoInterval')];
      const values = fields.map(f => Number(f.value));
      const limits = [[1, 120], [1, 60], [1, 120], [2, 10]];
      if (
        fields.some(
          (f, i) =>
            !f.value.trim() ||
            !f.checkValidity() ||
            !Number.isInteger(values[i]) ||
            values[i] < limits[i][0] ||
            values[i] > limits[i][1]
        )
      ) {
        UI.pomodoroSettingsError = 'settings.pomoErr';
      } else {
        const p = S.pomodoro;
        p.focusMinutes = values[0];
        p.shortBreakMinutes = values[1];
        p.longBreakMinutes = values[2];
        p.longBreakEvery = values[3];
        p.running = false;
        p.startedAt = 0;
        p.remainingMs = pomodoroDuration(p, p.phase);
        UI.pomodoroSettingsError = '';
        showToast(t('settings.pomoSavedToast'), { type: 'ok' });
        mutated = true;
      }
      break;
    }
    case 'range':
      UI.statRange = parseInt(id, 10) === 90 ? 90 : 30;
      break;
    case 'habitrange':
      UI.habitGridRange = parseInt(id, 10) === 30 ? 30 : 14;
      break;
    case 'togglearchived':
      UI.showArchivedHabits = !UI.showArchivedHabits;
      break;
    case 'dropdowntoggle':
      UI.calendarOpen = false;
      if (UI.openDropdownId === id) {
        closeDropdownState();
      } else {
        closeDropdownState();
        UI.openDropdownId = id;
      }
      UI.focusTarget = `dropdown-${id}`;
      break;
    case 'dropdownCategoryStart':
      UI.categoryDropdownAdding = true;
      UI.categoryDropdownDraft = '';
      UI.categoryDropdownError = '';
      UI.openDropdownId = 'cat';
      UI.focusTarget = 'dropdownCategoryName';
      break;
    case 'dropdownCategoryCreate': {
      const raw = $('dropdownCategoryName').value;
      const name = raw.trim();
      UI.categoryDropdownDraft = raw;
      UI.categoryDropdownError = '';
      if (!name) UI.categoryDropdownError = 'cat.errEmpty';
      else if (!validCategoryName(name)) UI.categoryDropdownError = 'cat.errLength';
      else if (S.categories.some(c => categoryKey(c) === categoryKey(name))) {
        UI.categoryDropdownError = 'cat.errExists';
      } else {
        S.categories.push(name);
        UI.activityCategory = name;
        closeDropdownState();
        UI.focusTarget = 'dropdown-cat';
        mutated = true;
      }
      if (UI.categoryDropdownError) UI.focusTarget = 'dropdownCategoryName';
      break;
    }
    case 'dropdownCategoryCancel':
      UI.categoryDropdownAdding = false;
      UI.categoryDropdownDraft = '';
      UI.categoryDropdownError = '';
      UI.openDropdownId = 'cat';
      UI.focusTarget = 'dropdown-cat';
      break;
    case 'dropdownselect': {
      const value = b.dataset.value;
      const input = $(id);
      if (input) input.value = value;
      if (id === 'cat') UI.activityCategory = value;
      else if (id === 'goalCat') UI.goalCategory = value;
      else if (id === 'editCat') UI.editingActivityCategory = value;
      else if (id === 'pomoCat') {
        S.pomodoro.autoLogCategory = value;
        mutated = true;
      }
      closeDropdownState();
      UI.focusTarget = `dropdown-${id}`;
      break;
    }
    case 'calendartoggle':
      UI.calendarOpen = !UI.calendarOpen;
      if (UI.calendarOpen) {
        const d = dateFromKey(UI.noteDay);
        UI.calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      }
      UI.focusTarget = 'noteDateToggle';
      break;
    case 'calendarprev':
    case 'calendarnext': {
      const dir = a === 'calendarprev' ? -1 : 1;
      const next = canNavigateCalendarMonth(UI.calendarMonth, dir);
      if (next) {
        UI.calendarMonth = next;
        UI.focusTarget = dir === -1 ? 'calendarPrev' : 'calendarNext';
      }
      break;
    }
    case 'notedate':
    case 'notetoday': {
      flushPendingNote();
      const day = a === 'notetoday' ? today : id;
      if (validDateKey(day) && day <= today) {
        UI.noteDay = day;
        const d = dateFromKey(day);
        UI.calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1);
        UI.calendarOpen = false;
        UI.focusTarget = 'noteDateToggle';
      }
      break;
    }
    case 'togglenoteslist':
      UI.notesListOpen = !UI.notesListOpen;
      if (UI.notesListOpen) UI.focusTarget = 'notesSearch';
      break;
    case 'editact': {
      UI.editingActivityId = UI.editingActivityId === id ? null : id;
      const activity = S.acts.find(x => x.id === id);
      UI.editingActivityCategory = activity ? activity.cat : S.categories[0];
      UI.activityEditError = '';
      break;
    }
    case 'saveact': {
      const activity = S.acts.find(x => x.id === id);
      const label = $('editLabel').value.trim();
      const category = $('editCat').value;
      const start = new Date($('editStart').value).getTime();
      const end = new Date($('editEnd').value).getTime();
      if (
        !activity ||
        !label ||
        !validCategoryName(category) ||
        (!S.categories.includes(category) && activity.cat !== category) ||
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end <= start
      ) {
        UI.activityEditError = 'history.editError';
      } else {
        activity.label = label.slice(0, 200);
        activity.cat = category;
        activity.start = start;
        activity.end = end;
        activity.updatedAt = Date.now();
        UI.editingActivityId = null;
        UI.editingActivityCategory = category;
        UI.activityEditError = '';
        mutated = true;
      }
      break;
    }
    case 'cancelact':
      UI.editingActivityId = null;
      UI.activityEditError = '';
      break;
    case 'moreacts':
      UI.historyLimit += 20;
      break;
    case 'tog': {
      const h = S.habits.find(x => x.id === id);
      if (h) {
        if (h.days[today]) delete h.days[today];
        else h.days[today] = 1;
        h.updatedAt = Date.now();
        mutated = true;
      }
      break;
    }
    case 'gt': {
      const h = S.habits.find(x => x.id === id);
      const k = b.dataset.d;
      if (h && validDateKey(k)) {
        if (h.days[k]) delete h.days[k];
        else h.days[k] = 1;
        h.updatedAt = Date.now();
        mutated = true;
      }
      break;
    }
    case 'addh': {
      const input = $('hn');
      const n = input ? input.value.trim() : '';
      if (!n) {
        showToast(t('habits.errEmpty'), { type: 'error' });
        shouldRender = false;
        break;
      }
      S.habits.push({ id: uid(), name: n.slice(0, 200), days: {}, goal: 7, archived: false, updatedAt: Date.now() });
      UI.focusTarget = 'hn';
      mutated = true;
      break;
    }
    case 'edith': {
      const h = S.habits.find(x => x.id === id);
      if (h) {
        UI.editingHabitId = h.id;
        UI.editingHabitDraft = h.name;
        UI.focusTarget = 'editHabitName';
      }
      break;
    }
    case 'savehabit': {
      const h = S.habits.find(x => x.id === id);
      const next = $('editHabitName') ? $('editHabitName').value.trim() : '';
      if (!next) {
        showToast(t('habits.errEmpty'), { type: 'error' });
        shouldRender = false;
        break;
      }
      if (h) {
        h.name = next.slice(0, 200);
        h.updatedAt = Date.now();
        mutated = true;
      }
      UI.editingHabitId = null;
      UI.editingHabitDraft = '';
      break;
    }
    case 'cancelhabit':
      UI.editingHabitId = null;
      UI.editingHabitDraft = '';
      break;
    case 'moveh': {
      const dir = parseInt(b.dataset.dir, 10);
      const activeIndices = S.habits
        .map((h, i) => (!h.archived ? i : -1))
        .filter(i => i >= 0);
      const pos = activeIndices.findIndex(i => S.habits[i].id === id);
      const targetPos = pos + dir;
      if (pos >= 0 && targetPos >= 0 && targetPos < activeIndices.length) {
        const i1 = activeIndices[pos];
        const i2 = activeIndices[targetPos];
        [S.habits[i1], S.habits[i2]] = [S.habits[i2], S.habits[i1]];
        mutated = true;
      }
      break;
    }
    case 'archiveh': {
      const h = S.habits.find(x => x.id === id);
      if (h) {
        h.archived = !h.archived;
        h.updatedAt = Date.now();
        mutated = true;
      }
      break;
    }
    case 'delh': {
      const h = S.habits.find(x => x.id === id);
      if (!h) break;
      const confirmed = await openConfirmModal({
        title: t('habits.deleteTitle'),
        message: t('habits.deleteMsg', { name: h.name }),
        confirmText: t('common.delete'),
        danger: true,
      });
      if (!confirmed) return;
      const idx = S.habits.findIndex(x => x.id === id);
      const snapshot = { ...h, days: { ...h.days } };
      const prevGoal = S.goals.habits[id];
      S.habits = S.habits.filter(x => x.id !== id);
      delete S.goals.habits[id];
      S.deleted.habits[id] = Date.now();
      mutated = true;
      showToast(t('habits.deletedToast', { name: snapshot.name }), {
        actionLabel: t('common.undo'),
        onAction: () => {
          snapshot.updatedAt = Date.now();
          S.habits.splice(Math.min(idx, S.habits.length), 0, snapshot);
          if (prevGoal) S.goals.habits[snapshot.id] = prevGoal;
          delete S.deleted.habits[snapshot.id];
          persistMutation();
          render();
          showToast(t('habits.restoredToast'), { type: 'ok' });
        },
      });
      break;
    }
    case 'addCategory': {
      const raw = $('newCategory').value;
      const name = raw.trim();
      UI.categoryDraft = raw;
      UI.focusTarget = 'newCategory';
      if (!name) UI.categoryError = 'cat.errEmpty';
      else if (!validCategoryName(name)) UI.categoryError = 'cat.errLength';
      else if (S.categories.some(c => categoryKey(c) === categoryKey(name))) {
        UI.categoryError = 'cat.errExists';
      } else {
        S.categories.push(name);
        UI.activityCategory = name;
        UI.goalCategory = name;
        UI.categoryDraft = '';
        UI.categoryError = '';
        mutated = true;
      }
      break;
    }
    case 'startCategoryRename': {
      const catName = b.dataset.value;
      UI.editingCategoryName = catName;
      UI.editingCategoryDraft = catName;
      UI.categoryError = '';
      UI.focusTarget = 'renameCategoryInput';
      break;
    }
    case 'saveCategoryRename': {
      const oldName = b.dataset.value;
      const newName = ($('renameCategoryInput')?.value || '').trim();
      if (!newName) {
        UI.categoryError = 'cat.errEmpty';
      } else if (!validCategoryName(newName)) {
        UI.categoryError = 'cat.errLength';
      } else if (
        categoryKey(newName) !== categoryKey(oldName) &&
        S.categories.some(c => categoryKey(c) === categoryKey(newName))
      ) {
        UI.categoryError = 'cat.errExists';
      } else {
        renameCategoryEverywhere(oldName, newName);
        UI.editingCategoryName = '';
        UI.editingCategoryDraft = '';
        UI.categoryError = '';
        mutated = true;
      }
      break;
    }
    case 'cancelCategoryRename':
      UI.editingCategoryName = '';
      UI.editingCategoryDraft = '';
      UI.categoryError = '';
      break;
    case 'delCategory': {
      const category = b.dataset.value;
      if (S.categories.length <= 1 || !S.categories.includes(category)) break;
      const confirmed = await openConfirmModal({
        title: t('cat.deleteConfirmTitle'),
        message: t('cat.deleteConfirmMsg', { name: category }),
        confirmText: t('common.delete'),
        danger: true,
      });
      if (!confirmed) return;
      S.categories = S.categories.filter(item => item !== category);
      delete S.goals.cats[category];
      delete S.categoryColors[category];
      updateCategorySelections();
      UI.categoryError = '';
      UI.focusTarget = 'newCategory';
      mutated = true;
      break;
    }
    case 'savecatgoal': {
      const c = $('goalCat').value;
      const m = parseInt($('goalMinutes').value, 10);
      if (!(m > 0) || !S.categories.includes(c)) {
        shouldRender = false;
        break;
      }
      S.goals.cats[c] = Math.min(m, 10080);
      mutated = true;
      break;
    }
    case 'delcatgoal': {
      const c = b.dataset.value;
      if (S.goals.cats[c] !== undefined) {
        delete S.goals.cats[c];
        mutated = true;
      }
      break;
    }
    case 'start': {
      const c = $('cat').value;
      const now = Date.now();
      S.run = {
        label: $('lbl').value.trim() || c,
        cat: c,
        start: now,
        paused: false,
        elapsedMs: 0,
        resumedAt: now,
      };
      UI.activityDraft = { label: '', hours: '', minutes: '', date: today };
      mutated = true;
      break;
    }
    case 'pauserun': {
      if (S.run && !S.run.paused) {
        S.run.elapsedMs = runElapsedMs(S.run);
        S.run.paused = true;
        S.run.resumedAt = 0;
        mutated = true;
      }
      break;
    }
    case 'resumerun': {
      if (S.run && S.run.paused) {
        S.run.paused = false;
        S.run.resumedAt = Date.now();
        mutated = true;
      }
      break;
    }
    case 'stop': {
      if (S.run) {
        const end = Date.now();
        const elapsed = runElapsedMs(S.run, end);
        S.acts.push({
          id: uid(),
          label: S.run.label,
          cat: S.run.cat,
          start: end - elapsed,
          end,
          updatedAt: end,
        });
        S.run = null;
        mutated = true;
      }
      break;
    }
    case 'cancelrun': {
      if (!S.run) break;
      const elapsedStr = clock(runElapsedMs(S.run));
      const confirmed = await openConfirmModal({
        title: t('today.cancelTimerTitle'),
        message: t('today.cancelTimerMsg', { time: elapsedStr }),
        confirmText: t('today.cancelTimer'),
        danger: true,
      });
      if (!confirmed) return;
      S.run = null;
      mutated = true;
      break;
    }
    case 'addm': {
      const hoursInput = $('hours');
      const minutesInput = $('minutes');
      const dateInput = $('actDate');
      hoursInput.setCustomValidity('');
      minutesInput.setCustomValidity('');
      if (dateInput) dateInput.setCustomValidity('');
      if (!hoursInput.value && !minutesInput.value) {
        hoursInput.setCustomValidity(t('today.errDurationRequired'));
        hoursInput.reportValidity();
        return;
      }
      if (!hoursInput.checkValidity()) { hoursInput.reportValidity(); return; }
      if (!minutesInput.checkValidity()) { minutesInput.reportValidity(); return; }
      const total = (Number(hoursInput.value) || 0) * 60 + (Number(minutesInput.value) || 0);
      if (!Number.isFinite(total) || total <= 0) {
        hoursInput.setCustomValidity(t('today.errDurationPositive'));
        hoursInput.reportValidity();
        return;
      }
      const chosenDate = dateInput && dateInput.value ? dateInput.value : today;
      if (!validDateKey(chosenDate) || chosenDate > today) {
        if (dateInput) {
          dateInput.setCustomValidity(t('today.errDateFuture'));
          dateInput.reportValidity();
        }
        return;
      }
      const c = $('cat').value;
      const { start, end } = computeManualActivityRange(chosenDate, total);
      S.acts.push({
        id: uid(),
        label: $('lbl').value.trim() || c,
        cat: c,
        start,
        end,
        updatedAt: Date.now(),
      });
      UI.activityDraft = { label: '', hours: '', minutes: '', date: today };
      mutated = true;
      break;
    }
    case 'dela': {
      const activity = S.acts.find(x => x.id === id);
      if (!activity) break;
      const confirmed = await openConfirmModal({
        title: t('history.deleteTitle'),
        message: t('history.deleteMsg', { label: activity.label }),
        confirmText: t('common.delete'),
        danger: true,
      });
      if (!confirmed) return;
      const snapshot = { ...activity };
      S.acts = S.acts.filter(x => x.id !== id);
      S.deleted.acts[id] = Date.now();
      if (UI.editingActivityId === id) UI.editingActivityId = null;
      mutated = true;
      showToast(t('history.deletedToast', { label: snapshot.label }), {
        actionLabel: t('common.undo'),
        onAction: () => {
          snapshot.updatedAt = Date.now();
          S.acts.push(snapshot);
          delete S.deleted.acts[snapshot.id];
          persistMutation();
          render();
        },
      });
      break;
    }
    case 'exp':
      triggerDownload(JSON.stringify({ version: 2, ...S }, null, 2), `f-mind-${today}.json`, 'application/json');
      return;
    case 'expcsv':
      triggerDownload(activitiesToCsv(S.acts), `f-mind-activities-${today}.csv`, 'text/csv;charset=utf-8');
      return;
    case 'imp':
      $('importFile').click();
      return;
    case 'restore': {
      const backupRes = restoreBackupFromLocal();
      if (!backupRes.ok) {
        showToast(t(backupRes.errorKey), { type: 'error' });
        return;
      }
      const confirmed = await openConfirmModal({
        title: t('settings.restoreTitle'),
        message: t('settings.restoreMsg'),
        confirmText: t('common.confirm'),
      });
      if (!confirmed) return;
      S = backupRes.state;
      updateCategorySelections();
      UI.categoryError = '';
      UI.categoryDraft = '';
      UI.storageError = '';
      mutated = true;
      showToast(t('settings.restoreDone'), { type: 'ok' });
      break;
    }
    case 'clearall': {
      const confirmed = await openConfirmModal({
        title: t('settings.clearAllTitle'),
        message: t('settings.clearAllMsg'),
        confirmText: t('settings.clearAll'),
        danger: true,
      });
      if (!confirmed) return;
      S = clearAllLocalData();
      updateCategorySelections();
      UI.storageError = '';
      UI.noteDay = today;
      showToast(t('settings.clearAllDone'), { type: 'ok' });
      break;
    }
    case 'syncnow':
      await runCloudSync(true);
      return;
    case 'signout':
      await cloudSignOut();
      auth.session = null;
      auth.syncStatus = 'idle';
      auth.lastSyncAt = 0;
      break;
    case 'deleteaccount': {
      const confirmed = await openConfirmModal({
        title: t('settings.accountDeleteTitle'),
        message: t('settings.accountDeleteMsg'),
        confirmText: t('settings.accountDeleteConfirm'),
        danger: true,
      });
      if (!confirmed) return;
      const { error } = await cloudDeleteAccount();
      if (error) {
        showToast(t('settings.accountDeleteError'), { type: 'error' });
        return;
      }
      auth.session = null;
      auth.syncStatus = 'idle';
      auth.lastSyncAt = 0;
      showToast(t('settings.accountDeleted'), { type: 'ok' });
      break;
    }
    case 'reportissue':
      void openReportModal({
        diagnostics: {
          appVersion: APP_VERSION,
          tab: UI.tab,
          theme: UI.theme,
          lang: document.documentElement.lang,
          online: navigator.onLine,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          userAgent: navigator.userAgent,
        },
      });
      shouldRender = false;
      break;
    case 'historycat':
    case 'catcolor':
      // Handled via change event
      return;
    default:
      shouldRender = false;
  }

  if (mutated) persistMutation();
  if (shouldRender) render();
});

document.addEventListener('keydown', e => {
  const target = e.target;
  const editingField = target instanceof HTMLElement && (
    target.isContentEditable || target.matches('input,textarea,select')
  );

  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat && !editingField && SHORTCUT_TABS[e.key]) {
    e.preventDefault();
    setActiveTab(SHORTCUT_TABS[e.key]);
    render();
    return;
  }

  if (UI.openDropdownId && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const menu = $(`menu-${UI.openDropdownId}`);
    if (menu && !menu.hidden && !UI.categoryDropdownAdding) {
      const options = Array.from(menu.querySelectorAll('.category-dropdown-option,.category-dropdown-add-trigger'));
      if (options.length) {
        e.preventDefault();
        const curIdx = options.indexOf(document.activeElement);
        const nextIdx = e.key === 'ArrowDown'
          ? (curIdx + 1) % options.length
          : (curIdx <= 0 ? options.length - 1 : curIdx - 1);
        options[nextIdx].focus();
      }
      return;
    }
  }

  if (target.id === 'dropdownCategoryName' && e.key === 'Enter') {
    e.preventDefault();
    document.querySelector('[data-a="dropdownCategoryCreate"]')?.click();
  } else if (target.id === 'newCategory' && e.key === 'Enter') {
    e.preventDefault();
    document.querySelector('[data-a="addCategory"]')?.click();
  } else if (target.id === 'hn' && e.key === 'Enter') {
    e.preventDefault();
    document.querySelector('[data-a="addh"]')?.click();
  } else if (target.id === 'editHabitName' && e.key === 'Enter') {
    e.preventDefault();
    document.querySelector('[data-a="savehabit"]')?.click();
  } else if (target.id === 'renameCategoryInput' && e.key === 'Enter') {
    e.preventDefault();
    document.querySelector('[data-a="saveCategoryRename"]')?.click();
  } else if (UI.calendarOpen && e.key === 'Escape') {
    UI.calendarOpen = false;
    UI.focusTarget = 'noteDateToggle';
    render();
  } else if (UI.openDropdownId && e.key === 'Escape') {
    UI.focusTarget = `dropdown-${UI.openDropdownId}`;
    closeDropdownState();
    render();
  }
});

document.addEventListener('input', e => {
  const target = e.target;
  if (target.id === 'lbl') { UI.activityDraft.label = target.value; return; }
  if (target.id === 'hours' || target.id === 'minutes') { UI.activityDraft[target.id] = target.value; return; }
  if (target.id === 'actDate') { UI.activityDraft.date = target.value; return; }
  if (target.id === 'dropdownCategoryName') { UI.categoryDropdownDraft = target.value; return; }
  if (target.id === 'editHabitName') { UI.editingHabitDraft = target.value; return; }
  if (target.id === 'renameCategoryInput') { UI.editingCategoryDraft = target.value; return; }

  if (target.id === 'notesSearch') {
    const pos = target.selectionStart;
    UI.notesSearch = target.value;
    render();
    const el = $('notesSearch');
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    return;
  }

  if (target.id === 'historySearch') {
    const pos = target.selectionStart;
    UI.historySearch = target.value;
    const container = $('v');
    const oldHistory = container.querySelector('section.card:last-of-type');
    if (oldHistory) {
      oldHistory.outerHTML = vActivityHistory(ctx());
    } else {
      render();
    }
    const el = $('historySearch');
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    return;
  }

  if (target.id !== 'todayNote') return;
  const value = target.value.slice(0, NOTE_MAX_LENGTH);
  if (value) {
    S.notes[UI.noteDay] = value;
    delete S.deleted.notes[UI.noteDay];
  } else {
    delete S.notes[UI.noteDay];
    S.deleted.notes[UI.noteDay] = Date.now();
  }
  const counter = $('noteCharCount');
  if (counter) counter.textContent = t('today.noteChars', { n: value.length, max: NOTE_MAX_LENGTH });
  const status = $('noteSaveStatus');
  if (status) status.textContent = t('today.noteSaving');
  if (noteSaveTimer) clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(() => {
    noteSaveTimer = null;
    persistMutation();
    const st = $('noteSaveStatus');
    if (st) st.textContent = UI.storageError ? t(UI.storageError) : t('today.noteSaved');
  }, 400);
});

document.addEventListener('change', async e => {
  const target = e.target;
  if (target.id === 'todayNote') {
    flushPendingNote();
    const st = $('noteSaveStatus');
    if (st) st.textContent = UI.storageError ? t(UI.storageError) : t('today.noteSaved');
    return;
  }
  if (target.id === 'historyCatFilter') {
    UI.historyCategory = target.value;
    render();
    return;
  }
  if (target.dataset.a === 'catcolor') {
    const cat = target.dataset.value;
    if (S.categories.includes(cat) && validHexColor(target.value)) {
      S.categoryColors[cat] = target.value.toLowerCase();
      persistMutation();
      render();
    }
    return;
  }
  if (target.dataset.a === 'goalh') {
    const h = S.habits.find(x => x.id === target.dataset.id);
    const goal = parseInt(target.value, 10);
    if (h && goal >= 1 && goal <= 7) {
      h.goal = goal;
      h.updatedAt = Date.now();
      S.goals.habits[h.id] = goal;
      persistMutation();
      render();
    }
    return;
  }
  if (target.id !== 'importFile' || !target.files.length) return;
  const file = target.files[0];
  if (file.size > 5 * 1024 * 1024) {
    showToast(t('settings.importTooLarge'), { type: 'error' });
    target.value = '';
    return;
  }
  try {
    const checked = validateData(JSON.parse(await file.text()));
    if (!checked.ok) {
      showToast(t('settings.importInvalid'), { type: 'error' });
      target.value = '';
      return;
    }
    const confirmed = await openConfirmModal({
      title: t('settings.importTitle'),
      message: t('settings.importMsg', {
        habits: checked.value.habits.length,
        acts: checked.value.acts.length,
        cats: checked.value.categories.length,
      }),
      confirmText: t('common.confirm'),
    });
    if (confirmed) {
      S = checked.value;
      updateCategorySelections();
      persistMutation();
      render();
      showToast(t('settings.importDone'), { type: 'ok' });
    }
  } catch {
    showToast(t('settings.importBadJson'), { type: 'error' });
  }
  target.value = '';
});

window.addEventListener('pagehide', flushPendingNote);
window.addEventListener('hashchange', () => {
  const hashTab = (location.hash || '').replace(/^#/, '');
  if (VALID_TABS.includes(hashTab) && hashTab !== UI.tab) {
    setActiveTab(hashTab);
    render();
  }
});

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  updateAppStatus('status.installAvailable', true);
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  updateAppStatus('status.installed', false);
});
window.addEventListener('online', () => {
  updateAppStatus('status.online', Boolean(installPrompt));
  void runCloudSync(false);
});
window.addEventListener('offline', () => {
  updateAppStatus('status.offline', Boolean(installPrompt));
});

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (UI.theme === 'system') applyTheme('system');
  });
}

registerAppServiceWorker({
  onInsecure: () => updateAppStatus('status.swInsecure', false),
  onReady: () => {
    updateAppStatus(navigator.onLine ? 'status.swReady' : 'status.offline', Boolean(installPrompt));
  },
  onError: () => updateAppStatus('status.swFailed', false),
  onBeforeReload: flushPendingNote,
});

// Initialization
applyTheme(UI.theme);
setLang(detectLang());
if (loaded.migrated) {
  saveStateToLocal(S);
}

// Immediately advance Pomodoro if it finished while tab was closed
if (S.pomodoro.running && pomodoroRemaining(S.pomodoro) <= 0) {
  handleAdvancePomodoro();
} else {
  render();
}

// Async hydration from IndexedDB if localStorage was wiped
void hydrateFromIndexedDB(S).then(recovered => {
  if (recovered) {
    S = recovered;
    updateCategorySelections();
    render();
  }
});

// Check Neon session and trigger initial sync
void getSession().then(session => {
  auth.session = session;
  if (session) {
    void runCloudSync(false);
  } else {
    render();
  }
});
onAuthStateChange(session => {
  const wasSignedIn = Boolean(auth.session);
  auth.session = session;
  if (session && !wasSignedIn) {
    void runCloudSync(false);
  } else {
    render();
  }
});

setInterval(updateClocks, 1000);
