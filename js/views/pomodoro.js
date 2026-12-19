import { esc, todayKey } from '../utils.js';
import { t } from '../i18n.js';
import { pomodoroDuration, pomodoroRemaining, formatPomodoroTime, syncPomodoroDaily } from '../pomodoro.js';
import { vCategoryDropdown } from './components.js';

export function vPomodoro(ctx) {
  const { S } = ctx;
  const p = S.pomodoro;
  syncPomodoroDaily(p, todayKey());
  const labels = {
    focus: t('pomo.focus'),
    shortBreak: t('pomo.shortBreak'),
    longBreak: t('pomo.longBreak'),
  };
  const remaining = pomodoroRemaining(p);
  const duration = pomodoroDuration(p, p.phase);
  const progress = Math.max(0, Math.min(100, (1 - remaining / Math.max(duration, 1)) * 100));
  const status = p.running ? t('pomo.running') : remaining < duration ? t('pomo.paused') : t('pomo.ready');

  let h = `<section class="card">`;
  h += `<div class="pomodoro-intro"><span class="pomodoro-kicker">${esc(t('pomo.kicker'))}</span><h2>${esc(t('pomo.title'))}</h2><p>${esc(t('pomo.subtitle'))}</p></div>`;
  h += `<div class="pomodoro-phases">${['focus', 'shortBreak', 'longBreak']
    .map(
      key =>
        `<button type="button" class="${p.phase === key ? 'on' : ''}" data-a="pomoPhase" data-id="${key}" aria-pressed="${p.phase === key}">${esc(labels[key])}</button>`
    )
    .join('')}</div>`;
  h += `<div class="pomodoro-stage"><div class="pomodoro-ring" id="pomodoroRing" style="--progress:${progress}%"><div class="pomodoro-ring-content"><strong class="pomodoro-time" id="pomodoroTimer" aria-live="off">${formatPomodoroTime(remaining)}</strong><span class="pomodoro-phase-label">${esc(labels[p.phase])}</span></div></div><span class="pomodoro-status" role="status" aria-live="polite">${esc(status)}</span></div>`;
  h += `<div class="pomodoro-controls">`;
  h += p.running
    ? `<button type="button" data-a="pomoPause">${esc(t('pomo.pause'))}</button>`
    : `<button type="button" data-a="pomoStart">${esc(remaining < duration ? t('pomo.resume') : t('pomo.start'))}</button>`;
  h += `<button type="button" class="g" data-a="pomoReset">${esc(t('pomo.reset'))}</button>`;
  h += `<button type="button" class="g" data-a="pomoSkip">${esc(t('pomo.skip'))}</button>`;
  h += `</div>`;
  h += `<div class="pomodoro-summary"><strong>${esc(t('pomo.todayCount', { n: p.dailySessions }))}</strong><span>·</span><span>${esc(t('pomo.totalCount', { n: p.completedSessions }))}</span><span>·</span><span>${esc(t('pomo.everyLong', { n: p.longBreakEvery }))}</span></div>`;
  if (p.dailySessions > 0) {
    h += `<div class="pomodoro-reset-day"><button type="button" class="x" data-a="pomoResetDay">${esc(t('pomo.resetToday'))}</button></div>`;
  }
  h += `</section>`;

  const validAutoCat = S.categories.includes(p.autoLogCategory) ? p.autoLogCategory : S.categories[0];
  h += `<section class="card"><h2>${esc(t('pomo.optionsTitle'))}</h2>`;
  h += `<div class="pomo-options">`;
  h += `<label class="row"><input type="checkbox" data-a="pomoToggleOpt" data-id="autoLog" ${p.autoLog ? 'checked' : ''}><span>${esc(t('pomo.autoLog'))}</span></label>`;
  if (p.autoLog) {
    h += `<div class="pomo-opt-row"><span class="mut">${esc(t('pomo.autoLogCat'))}</span>${vCategoryDropdown(ctx, 'pomoCat', validAutoCat, { opensUp: true, allowAdd: false })}</div>`;
  }
  h += `<label class="row"><input type="checkbox" data-a="pomoToggleOpt" data-id="soundEnabled" ${p.soundEnabled ? 'checked' : ''}><span>${esc(t('pomo.sound'))}</span></label>`;
  h += `<label class="row"><input type="checkbox" data-a="pomoToggleOpt" data-id="notifyEnabled" ${p.notifyEnabled ? 'checked' : ''}><span>${esc(t('pomo.notify'))}</span></label>`;
  h += `</div></section>`;

  h += `<section class="card"><h2>${esc(t('pomo.tipTitle'))}</h2><p class="mut">${esc(t('pomo.tipBody', { n: p.longBreakEvery }))}</p><div class="f"><button type="button" class="g" data-a="tab" data-id="settings">${esc(t('pomo.adjustDurations'))}</button></div></section>`;
  return h;
}
