import { pad, todayKey, uid } from './utils.js';

export function pomodoroDuration(pomo, phase = pomo.phase) {
  const minutes = phase === 'focus'
    ? pomo.focusMinutes
    : phase === 'longBreak'
      ? pomo.longBreakMinutes
      : pomo.shortBreakMinutes;
  return minutes * 60000;
}

export function pomodoroRemaining(pomo, now = Date.now()) {
  if (!pomo.running) return Math.max(0, pomo.remainingMs);
  return Math.max(0, Math.min(pomo.remainingMs, pomo.remainingMs - (now - pomo.startedAt)));
}

export function formatPomodoroTime(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

export function syncPomodoroDaily(pomo, today = todayKey()) {
  if (pomo.dailyDate !== today) {
    pomo.dailyDate = today;
    pomo.dailySessions = 0;
    return true;
  }
  return false;
}

export function skipPomodoroPhase(pomo) {
  if (pomo.phase === 'focus') {
    pomo.phase = (pomo.completedSessions + 1) % pomo.longBreakEvery === 0
      ? 'longBreak'
      : 'shortBreak';
  } else {
    pomo.phase = 'focus';
  }
  pomo.running = false;
  pomo.startedAt = 0;
  pomo.remainingMs = pomodoroDuration(pomo, pomo.phase);
  return pomo.phase;
}

export function advancePomodoroState(state, now = Date.now()) {
  const p = state.pomodoro;
  syncPomodoroDaily(p, todayKey(new Date(now)));
  const finishedPhase = p.phase;
  let loggedActivity = null;

  if (finishedPhase === 'focus') {
    p.completedSessions++;
    p.dailySessions++;
    if (p.autoLog) {
      const validCat = state.categories.includes(p.autoLogCategory)
        ? p.autoLogCategory
        : state.categories[0];
      const duration = pomodoroDuration(p, 'focus');
      loggedActivity = {
        id: uid(),
        label: 'Pomodoro',
        cat: validCat,
        start: now - duration,
        end: now,
        updatedAt: now,
      };
      state.acts.push(loggedActivity);
    }
    p.phase = p.completedSessions % p.longBreakEvery === 0 ? 'longBreak' : 'shortBreak';
  } else {
    p.phase = 'focus';
  }

  p.running = false;
  p.startedAt = 0;
  p.remainingMs = pomodoroDuration(p, p.phase);
  return { finishedPhase, nextPhase: p.phase, loggedActivity };
}

export function playChime() {
  try {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [523.25, 659.25];
    tones.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.0001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.48);
    });
    setTimeout(() => { ctx.close().catch(() => {}); }, 900);
  } catch {}
}

export function notifyPhaseComplete(nextPhase, tFn) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const nextLabel = tFn(`pomo.${nextPhase}`);
    new Notification('F-Mind', {
      body: tFn('pomo.doneToast', { next: nextLabel }),
      icon: './icon-192.png',
    });
  } catch {}
}

export function updateDocumentTitle(pomo, baseTitle, tFn, now = Date.now()) {
  if (typeof document === 'undefined') return;
  if (pomo && pomo.running) {
    const remaining = formatPomodoroTime(pomodoroRemaining(pomo, now));
    document.title = `${remaining} · ${tFn(`pomo.${pomo.phase}`)} — F-Mind`;
  } else {
    document.title = baseTitle;
  }
}
