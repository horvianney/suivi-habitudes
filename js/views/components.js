import { esc, dk, addD, todayKey } from '../utils.js';
import { t, getLocale } from '../i18n.js';

export function vNoteCalendar(ctx) {
  const { S, UI } = ctx;
  const locale = getLocale();
  const today = todayKey();
  const monthStart = new Date(UI.calendarMonth.getFullYear(), UI.calendarMonth.getMonth(), 1);
  const offset = (monthStart.getDay() + 6) % 7;
  const now = new Date();
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const atCurrentMonth = monthStart.getTime() >= currentMonth.getTime();
  const monthLabel = monthStart.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' })
  );

  let h = `<div class="date-picker" id="noteCalendar" role="dialog" aria-label="${esc(t('cal.dialogAria'))}">`;
  h += `<div class="date-picker-head">`;
  h += `<button class="g" type="button" id="calendarPrev" data-a="calendarprev" aria-label="${esc(t('cal.prevMonth'))}">‹</button>`;
  h += `<strong>${esc(monthLabel)}</strong>`;
  h += `<button class="g" type="button" id="calendarNext" data-a="calendarnext" aria-label="${esc(t('cal.nextMonth'))}" ${atCurrentMonth ? 'disabled' : ''}>›</button>`;
  h += `</div><div class="date-picker-grid" role="group" aria-label="${esc(monthLabel)}">`;
  h += weekdays
    .map(day => `<span class="date-picker-weekday" aria-hidden="true">${esc(day.replace('.', ''))}</span>`)
    .join('');

  for (let i = 0; i < 42; i++) {
    const date = addD(monthStart, i - offset);
    const key = dk(date);
    const sameMonth = date.getMonth() === monthStart.getMonth();
    const selected = key === UI.noteDay;
    const isToday = key === today;
    const future = key > today;
    const hasNote = Boolean(S.notes[key] && S.notes[key].trim().length > 0);
    const baseLabel = date.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const fullLabel = hasNote ? `${baseLabel} — ${t('cal.hasNote')}` : baseLabel;
    const classes = [
      'date-picker-day',
      sameMonth ? '' : 'other-month',
      isToday ? 'today' : '',
      selected ? 'selected' : '',
      hasNote ? 'has-note' : '',
    ].filter(Boolean).join(' ');
    h += `<button class="${classes}" type="button" data-a="notedate" data-id="${key}" aria-label="${esc(fullLabel)}" aria-pressed="${selected}" ${future ? 'disabled' : ''}>${date.getDate()}</button>`;
  }

  h += `</div><div class="date-picker-foot"><button class="g" type="button" data-a="notetoday">${esc(t('cal.today'))}</button></div></div>`;
  return h;
}

export function vCategoryDropdown(ctx, id, value, { opensUp = id !== 'cat', allowAdd = id === 'cat' } = {}) {
  const { S, UI } = ctx;
  const isAdding = allowAdd && UI.categoryDropdownAdding && UI.openDropdownId === id;
  const baseCats = !S.categories.includes(value) && value ? [value, ...S.categories] : S.categories;
  const addCategory = allowAdd
    ? `<div class="category-dropdown-add">${
        isAdding
          ? `<div class="category-dropdown-add-form">
              <input type="text" id="dropdownCategoryName" maxlength="40" value="${esc(UI.categoryDropdownDraft)}" placeholder="${esc(t('cat.newPlaceholder'))}" aria-label="${esc(t('cat.newAria'))}" ${UI.categoryDropdownError ? 'aria-describedby="dropdownCategoryError"' : ''}>
              <div class="category-dropdown-add-actions">
                <button type="button" data-a="dropdownCategoryCreate">${esc(t('common.create'))}</button>
                <button class="g" type="button" data-a="dropdownCategoryCancel">${esc(t('common.cancel'))}</button>
              </div>
              ${UI.categoryDropdownError ? `<p class="category-dropdown-error" id="dropdownCategoryError" role="alert">${esc(t(UI.categoryDropdownError))}</p>` : ''}
            </div>`
          : `<button class="category-dropdown-add-trigger" type="button" data-a="dropdownCategoryStart">${esc(t('cat.addTrigger'))}</button>`
      }</div>`
    : '';

  const categoryOptions = isAdding
    ? ''
    : baseCats
        .map(
          category =>
            `<button class="category-dropdown-option" type="button" role="option" aria-selected="${category === value}" data-a="dropdownselect" data-id="${esc(id)}" data-value="${esc(category)}" aria-pressed="${category === value}"><span>${esc(category)}</span>${
              category === value
                ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
                : ''
            }</button>`
        )
        .join('');

  const menu = `<div class="category-dropdown-menu" id="menu-${esc(id)}" role="listbox" aria-label="${esc(t('common.category'))}" ${
    UI.openDropdownId === id ? '' : 'hidden'
  }>${categoryOptions}${addCategory}</div>`;

  return `<div class="category-dropdown${opensUp ? ' opens-up' : ''}">
    <input type="hidden" id="${esc(id)}" value="${esc(value)}">
    <button class="category-dropdown-trigger" type="button" id="dropdown-${esc(id)}" data-a="dropdowntoggle" data-id="${esc(id)}" aria-haspopup="listbox" aria-expanded="${UI.openDropdownId === id}" aria-controls="menu-${esc(id)}">
      <span>${esc(value)}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
    </button>
    ${menu}
  </div>`;
}

export function vActivityEditForm(ctx, a) {
  const { UI } = ctx;
  const id = esc(a.id);
  return `<div class="activity-edit">
    <label>${esc(t('history.name'))}<input type="text" id="editLabel" maxlength="200" value="${esc(a.label)}"></label>
    <div class="activity-edit-field"><span>${esc(t('common.category'))}</span>${vCategoryDropdown(ctx, 'editCat', UI.editingActivityCategory, { opensUp: true, allowAdd: false })}</div>
    <label>${esc(t('history.start'))}<input type="datetime-local" id="editStart" value="${esc(localDate(a.start))}"></label>
    <label>${esc(t('history.end'))}<input type="datetime-local" id="editEnd" value="${esc(localDate(a.end))}"></label>
  </div>
  ${UI.activityEditError ? `<p class="edit-error" role="alert">${esc(t(UI.activityEditError))}</p>` : ''}
  <div class="f">
    <button type="button" data-a="saveact" data-id="${id}">${esc(t('common.save'))}</button>
    <button type="button" class="g" data-a="cancelact">${esc(t('common.cancel'))}</button>
  </div>`;
}

import { localInputDate as localDate } from '../utils.js';
