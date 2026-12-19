import { NOTE_MAX_LENGTH } from '../config.js';
import { esc, dur, clock, actDay, streak, todayKey, dateFromKey, runElapsedMs } from '../utils.js';
import { t, getLocale } from '../i18n.js';
import { vNoteCalendar, vCategoryDropdown, vActivityEditForm } from './components.js';

export function vToday(ctx) {
  const { S, UI } = ctx;
  const locale = getLocale();
  const today = todayKey();
  const hs = S.habits.filter(h => !h.archived);
  const done = hs.filter(h => h.days[today]).length;
  const pct = hs.length ? Math.round((done / hs.length) * 100) : 0;
  const acts = S.acts.filter(a => actDay(a) === today).sort((a, b) => b.start - a.start);
  const tot = acts.reduce((s, a) => s + Math.max(0, a.end - a.start), 0);

  let h = `<section class="card"><h2>${esc(t('today.habitsTitle'))} <span class="mut">${esc(t('today.habitsCount', { done, total: hs.length }))}</span></h2>`;
  h += `<div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t('today.habitsTitle'))}"><i style="width:${pct}%"></i></div>`;
  h += hs.length
    ? hs
        .map(
          x =>
            `<label class="row"><input type="checkbox" data-a="tog" data-id="${esc(x.id)}" ${x.days[today] ? 'checked' : ''}><span>${esc(x.name)}</span><small class="mut">${esc(t('today.streakShort', { n: streak(x) }))}</small></label>`
        )
        .join('')
    : `<p class="mut">${esc(t('today.habitsEmpty'))}</p>`;
  h += `</section>`;

  h += `<section class="card"><h2>${esc(t('today.activityTitle'))}</h2>`;
  if (S.run) {
    const elapsed = runElapsedMs(S.run);
    const pausedLabel = S.run.paused ? ` · ${esc(t('today.timerPaused'))}` : '';
    h += `<div class="mut">${esc(S.run.label)} (${esc(S.run.cat)})${pausedLabel}</div>`;
    h += `<div class="big" id="el">${clock(elapsed)}</div>`;
    h += `<div class="f">`;
    h += S.run.paused
      ? `<button type="button" data-a="resumerun">${esc(t('today.resumeTimer'))}</button>`
      : `<button type="button" class="g" data-a="pauserun">${esc(t('today.pauseTimer'))}</button>`;
    h += `<button type="button" class="stop" data-a="stop">${esc(t('today.stopTimer'))}</button>`;
    h += `<button type="button" class="x" data-a="cancelrun">${esc(t('today.cancelTimer'))}</button>`;
    h += `</div>`;
  } else {
    h += `<div class="f">`;
    h += `<input type="text" id="lbl" value="${esc(UI.activityDraft.label)}" placeholder="${esc(t('today.activityPlaceholder'))}" aria-label="${esc(t('today.activityPlaceholder'))}">`;
    h += vCategoryDropdown(ctx, 'cat', UI.activityCategory, { opensUp: false, allowAdd: true });
    h += `</div>`;
    h += `<div class="f">`;
    h += `<button type="button" data-a="start">${esc(t('today.startTimer'))}</button>`;
    h += `<label class="duration-field"><input type="number" id="hours" min="0" max="24" step="any" value="${esc(UI.activityDraft.hours)}" placeholder="0" aria-label="${esc(t('today.hoursAria'))}"><span aria-hidden="true">h</span></label>`;
    h += `<label class="duration-field"><input type="number" id="minutes" min="0" max="1440" step="1" value="${esc(UI.activityDraft.minutes)}" placeholder="0" aria-label="${esc(t('today.minutesAria'))}"><span aria-hidden="true">min</span></label>`;
    h += `<input type="date" id="actDate" class="date-inline" max="${today}" value="${esc(UI.activityDraft.date || today)}" aria-label="${esc(t('today.dateAria'))}">`;
    h += `<button type="button" class="g" data-a="addm">${esc(t('today.addManual'))}</button>`;
    h += `</div>`;
  }
  h += `</section>`;

  h += `<section class="card"><h2>${esc(t('today.todayTitle'))} <span class="mut">${esc(t('today.totalDur', { dur: dur(tot) }))}</span></h2>`;
  if (!acts.length) {
    h += `<p class="mut">${esc(t('today.actsEmpty'))}</p>`;
  } else {
    h += acts
      .map(a => {
        const id = esc(a.id);
        const editing = UI.editingActivityId === a.id;
        let item = `<div class="row history-item"><span>${esc(a.label)} <small class="mut">${esc(a.cat)}</small></span><small class="mut">${dur(a.end - a.start)}</small>`;
        item += `<button type="button" class="g btn-sm" data-a="editact" data-id="${id}">${esc(editing ? t('common.close') : t('common.edit'))}</button>`;
        item += `<button type="button" class="x" data-a="dela" data-id="${id}" aria-label="${esc(t('common.delete'))} ${esc(a.label)}">✕</button></div>`;
        if (editing) item += vActivityEditForm(ctx, a);
        return item;
      })
      .join('');
  }
  h += `</section>`;

  const selectedDate = dateFromKey(UI.noteDay);
  const rawDateLabel = selectedDate.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const dateLabel = rawDateLabel.charAt(0).toUpperCase() + rawDateLabel.slice(1);
  const currentNote = S.notes[UI.noteDay] || '';
  const allNoteEntries = Object.entries(S.notes)
    .filter(([, text]) => text && text.trim().length > 0)
    .sort((a, b) => b[0].localeCompare(a[0]));
  const query = UI.notesSearch.trim().toLowerCase();
  const filteredNotes = query
    ? allNoteEntries.filter(([d, text]) => d.includes(query) || text.toLowerCase().includes(query))
    : allNoteEntries;

  h += `<section class="card"><h2>${esc(t('today.notesTitle'))}</h2>`;
  h += `<div class="note-date-field"><label for="noteDateToggle">${esc(t('today.noteDateLabel'))}</label>`;
  h += `<button class="note-date-toggle" type="button" id="noteDateToggle" data-a="calendartoggle" aria-haspopup="dialog" aria-expanded="${UI.calendarOpen}">`;
  h += `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>`;
  h += `<span>${esc(dateLabel)}</span>`;
  h += `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>`;
  h += `</button>${UI.calendarOpen ? vNoteCalendar(ctx) : ''}</div>`;
  h += `<textarea class="note-field" id="todayNote" maxlength="${NOTE_MAX_LENGTH}" placeholder="${esc(t('today.notePlaceholder'))}" aria-label="${esc(t('today.notesTitle'))}">${esc(currentNote)}</textarea>`;
  h += `<div class="note-meta"><small class="mut" id="noteSaveStatus">${esc(t('today.noteSaved'))}</small><small class="mut" id="noteCharCount">${esc(t('today.noteChars', { n: currentNote.length, max: NOTE_MAX_LENGTH }))}</small></div>`;

  h += `<div class="notes-browse"><button type="button" class="g btn-sm" data-a="togglenoteslist" aria-expanded="${UI.notesListOpen}">${esc(t('today.notesBrowse', { n: allNoteEntries.length }))}</button>`;
  if (UI.notesListOpen) {
    h += `<div class="notes-list-panel">`;
    h += `<input type="text" id="notesSearch" value="${esc(UI.notesSearch)}" placeholder="${esc(t('today.notesSearchPlaceholder'))}" aria-label="${esc(t('common.search'))}">`;
    if (!allNoteEntries.length) {
      h += `<p class="mut">${esc(t('today.notesEmpty'))}</p>`;
    } else if (!filteredNotes.length) {
      h += `<p class="mut">${esc(t('today.notesNoMatch'))}</p>`;
    } else {
      h += `<ul class="notes-list">${filteredNotes
        .slice(0, 30)
        .map(([day, text]) => {
          const preview = text.trim().replace(/\s+/g, ' ').slice(0, 110);
          return `<li><button type="button" class="notes-list-item" data-a="notedate" data-id="${esc(day)}"><strong>${esc(day)}</strong><span>${esc(preview)}${text.length > 110 ? '…' : ''}</span></button></li>`;
        })
        .join('')}</ul>`;
    }
    h += `</div>`;
  }
  h += `</div></section>`;
  return h;
}
