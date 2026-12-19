import { esc, dk, addD, streak, bestStreak, todayKey } from '../utils.js';
import { t } from '../i18n.js';

function renderHabitCard(ctx, x, index, activeCount, isArchived) {
  const { S, UI } = ctx;
  const today = todayKey();
  const gridDaysCount = UI.habitGridRange === 30 ? 30 : 14;
  const days = [];
  for (let i = gridDaysCount - 1; i >= 0; i--) days.push(addD(new Date(), -i));
  const last7 = [];
  for (let i = 6; i >= 0; i--) last7.push(addD(new Date(), -i));
  const doneWeek = last7.filter(d => x.days[dk(d)]).length;
  const goal = x.goal || S.goals.habits[x.id] || 7;
  const pct = Math.min((doneWeek / goal) * 100, 100);
  const id = esc(x.id);
  const editing = UI.editingHabitId === x.id;

  let h = `<section class="card${isArchived ? ' habit-archived' : ''}">`;
  if (editing) {
    h += `<div class="f"><input type="text" id="editHabitName" maxlength="200" value="${esc(UI.editingHabitDraft)}" aria-label="${esc(t('common.rename'))}"><button type="button" data-a="savehabit" data-id="${id}">${esc(t('common.save'))}</button><button type="button" class="g" data-a="cancelhabit">${esc(t('common.cancel'))}</button></div>`;
  } else {
    h += `<div class="habit-head"><h2>${esc(x.name)}${isArchived ? ` <span class="badge">${esc(t('habits.archivedBadge'))}</span>` : ''}</h2>`;
    h += `<div class="habit-actions">`;
    if (!isArchived) {
      h += `<button type="button" class="x" data-a="moveh" data-id="${id}" data-dir="-1" aria-label="${esc(t('common.moveUp'))}" ${index === 0 ? 'disabled' : ''}>↑</button>`;
      h += `<button type="button" class="x" data-a="moveh" data-id="${id}" data-dir="1" aria-label="${esc(t('common.moveDown'))}" ${index === activeCount - 1 ? 'disabled' : ''}>↓</button>`;
      h += `<button type="button" class="x" data-a="edith" data-id="${id}" aria-label="${esc(t('common.rename'))} ${esc(x.name)}">${esc(t('common.rename'))}</button>`;
    }
    h += `<button type="button" class="x" data-a="archiveh" data-id="${id}" aria-label="${esc(isArchived ? t('common.unarchive') : t('common.archive'))} ${esc(x.name)}">${esc(isArchived ? t('common.unarchive') : t('common.archive'))}</button>`;
    h += `<button type="button" class="x" data-a="delh" data-id="${id}" aria-label="${esc(t('common.delete'))} ${esc(x.name)}">✕</button>`;
    h += `</div></div>`;
  }

  h += `<div class="mut">${esc(t('habits.summary', { streak: streak(x), best: bestStreak(x), done: doneWeek, goal }))}</div>`;
  h += `<div class="bar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%;background:var(--ok)"></i></div>`;
  h += `<div class="f habit-controls"><label class="mut" for="goal-${id}">${esc(t('habits.weeklyGoal'))}</label><input id="goal-${id}" type="number" min="1" max="7" value="${goal}" data-a="goalh" data-id="${id}" aria-label="${esc(t('habits.daysPerWeek'))}"></div>`;
  h += `<div class="grid${gridDaysCount === 30 ? ' grid-30' : ''}">${days
    .map(d => {
      const k = dk(d);
      return `<button type="button" data-a="gt" data-id="${id}" data-d="${k}" class="${x.days[k] ? 'on' : ''} ${k === today ? 't' : ''}" aria-label="${k}" aria-pressed="${Boolean(x.days[k])}">${d.getDate()}</button>`;
    })
    .join('')}</div></section>`;
  return h;
}

export function vHabits(ctx) {
  const { S, UI } = ctx;
  const active = S.habits.filter(h => !h.archived);
  const archived = S.habits.filter(h => h.archived);
  const gridRange = UI.habitGridRange === 30 ? 30 : 14;

  let h = `<section class="card"><div class="habits-top"><h2>${esc(t('habits.newTitle'))}</h2>`;
  h += `<div class="segmented" role="group" aria-label="Période"><button type="button" class="${gridRange === 14 ? 'on' : ''}" data-a="habitrange" data-id="14">${esc(t('habits.range14'))}</button><button type="button" class="${gridRange === 30 ? 'on' : ''}" data-a="habitrange" data-id="30">${esc(t('habits.range30'))}</button></div></div>`;
  h += `<div class="f"><input type="text" id="hn" maxlength="200" placeholder="${esc(t('habits.newPlaceholder'))}" aria-label="${esc(t('habits.newAria'))}"><button type="button" data-a="addh">${esc(t('common.add'))}</button></div></section>`;

  if (!active.length) {
    h += `<section class="card"><p class="mut">${esc(t('habits.empty'))}</p></section>`;
  } else {
    h += active.map((x, idx) => renderHabitCard(ctx, x, idx, active.length, false)).join('');
  }

  if (archived.length) {
    h += `<div class="f archive-toggle"><button type="button" class="g" data-a="togglearchived">${esc(UI.showArchivedHabits ? t('habits.hideArchived', { n: archived.length }) : t('habits.showArchived', { n: archived.length }))}</button></div>`;
    if (UI.showArchivedHabits) {
      h += archived.map((x, idx) => renderHabitCard(ctx, x, idx, archived.length, true)).join('');
    }
  }
  return h;
}
