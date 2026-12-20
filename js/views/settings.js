import { esc, getCategoryColor } from '../utils.js';
import { t, getLang } from '../i18n.js';

export function vSettings(ctx) {
  const { S, UI, auth } = ctx;
  const p = S.pomodoro;
  const lang = getLang();

  // Account & Sync card
  let h = `<section class="card"><h2>${esc(t('settings.accountTitle'))}</h2>`;
  if (!auth.session) {
    h += `<p class="mut">${esc(t('settings.accountLocalDesc'))}</p>`;
    h += `<div class="f"><a class="btn-link" href="./auth.html?mode=login">${esc(t('settings.accountSignIn'))}</a></div>`;
  } else {
    const email = auth.session.user?.email || '';
    let syncBadge = t('settings.syncIdle');
    let badgeClass = '';
    if (auth.syncing) {
      syncBadge = t('settings.accountSyncing');
    } else if (auth.syncStatus === 'ok' && auth.lastSyncAt) {
      syncBadge = t('settings.syncOk', { time: new Date(auth.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      badgeClass = 'ok';
    } else if (auth.syncStatus === 'offline') {
      syncBadge = t('settings.syncOffline');
      badgeClass = 'warn';
    } else if (auth.syncStatus === 'schema_missing') {
      syncBadge = t('settings.syncSchemaMissing');
      badgeClass = 'warn';
    } else if (auth.syncStatus === 'error') {
      syncBadge = t('settings.syncError');
      badgeClass = 'err';
    }
    h += `<div class="account-box"><div><span class="mut">${esc(t('settings.accountConnectedAs'))}</span> <strong>${esc(email)}</strong></div><span class="sync-badge ${badgeClass}">${esc(syncBadge)}</span></div>`;
    h += `<div class="f settings-backup-actions">`;
    h += `<button type="button" class="g" data-a="syncnow" ${auth.syncing ? 'disabled' : ''}>${esc(auth.syncing ? t('settings.accountSyncing') : t('settings.accountSyncNow'))}</button>`;
    h += `<button type="button" class="g" data-a="signout">${esc(t('settings.accountSignOut'))}</button>`;
    h += `<button type="button" class="x danger-text" data-a="deleteaccount">${esc(t('settings.accountDelete'))}</button>`;
    h += `</div>`;
  }
  h += `</section>`;

  // Appearance & Language card
  h += `<section class="card"><h2>${esc(t('settings.appearanceTitle'))}</h2>`;
  h += `<div class="pref-row"><span class="mut">${esc(t('settings.themeLabel'))}</span><div class="segmented" role="group" aria-label="${esc(t('settings.themeLabel'))}">`;
  h += [['system', t('settings.themeSystem')], ['light', t('settings.themeLight')], ['dark', t('settings.themeDark')]]
    .map(
      ([val, label]) =>
        `<button type="button" class="${UI.theme === val ? 'on' : ''}" data-a="settheme" data-id="${val}" aria-pressed="${UI.theme === val}">${esc(label)}</button>`
    )
    .join('');
  h += `</div></div>`;
  h += `<div class="pref-row"><span class="mut">${esc(t('settings.langLabel'))}</span><div class="segmented" role="group" aria-label="${esc(t('settings.langLabel'))}">`;
  h += [['fr', 'FR'], ['en', 'EN']]
    .map(
      ([val, label]) =>
        `<button type="button" class="${lang === val ? 'on' : ''}" data-a="setlang" data-id="${val}" aria-pressed="${lang === val}">${label}</button>`
    )
    .join('');
  h += `</div></div></section>`;

  // Pomodoro settings card
  h += `<section class="card"><h2>${esc(t('settings.pomoTitle'))}</h2><p class="mut">${esc(t('settings.pomoDesc'))}</p>`;
  h += `<div class="settings-grid">`;
  h += `<label for="pomoFocus">${esc(t('settings.pomoFocus'))}<input id="pomoFocus" type="number" min="1" max="120" step="1" value="${p.focusMinutes}"></label>`;
  h += `<label for="pomoShort">${esc(t('settings.pomoShort'))}<input id="pomoShort" type="number" min="1" max="60" step="1" value="${p.shortBreakMinutes}"></label>`;
  h += `<label for="pomoLong">${esc(t('settings.pomoLong'))}<input id="pomoLong" type="number" min="1" max="120" step="1" value="${p.longBreakMinutes}"></label>`;
  h += `<label for="pomoInterval">${esc(t('settings.pomoInterval'))}<input id="pomoInterval" type="number" min="2" max="10" step="1" value="${p.longBreakEvery}"></label>`;
  h += `</div>`;
  if (UI.pomodoroSettingsError) {
    h += `<p class="settings-error" role="alert">${esc(t(UI.pomodoroSettingsError))}</p>`;
  }
  h += `<div class="f"><button type="button" data-a="savePomoSettings">${esc(t('settings.pomoSave'))}</button></div>`;
  h += `<p class="settings-note">${esc(t('settings.pomoNote'))}</p></section>`;

  // Categories management card
  h += `<section class="card"><h2>${esc(t('settings.catsTitle'))}</h2><p class="mut">${esc(t('settings.catsDesc'))}</p>`;
  if (UI.categoryError) {
    h += `<p class="settings-error" role="alert">${esc(t(UI.categoryError))}</p>`;
  }
  h += `<div class="f"><input type="text" id="newCategory" maxlength="40" value="${esc(UI.categoryDraft)}" placeholder="${esc(t('settings.catsPlaceholder'))}" aria-label="${esc(t('settings.catsPlaceholder'))}"><button type="button" data-a="addCategory">${esc(t('common.add'))}</button></div>`;
  h += `<div class="category-management-list" role="list">`;
  h += S.categories
    .map(category => {
      const color = getCategoryColor(category, S.categoryColors, S.categories);
      const isEditing = UI.editingCategoryName === category;
      if (isEditing) {
        return `<div class="category-management-item editing" role="listitem">
          <input type="text" id="renameCategoryInput" maxlength="40" value="${esc(UI.editingCategoryDraft)}" aria-label="${esc(t('common.rename'))}">
          <div class="cat-item-actions">
            <button type="button" class="btn-sm" data-a="saveCategoryRename" data-value="${esc(category)}">${esc(t('common.save'))}</button>
            <button type="button" class="g btn-sm" data-a="cancelCategoryRename">${esc(t('common.cancel'))}</button>
          </div>
        </div>`;
      }
      return `<div class="category-management-item" role="listitem">
        <div class="cat-item-left">
          <input type="color" class="cat-color-input" data-a="catcolor" data-value="${esc(category)}" value="${esc(color)}" aria-label="${esc(t('cat.colorAria', { name: category }))}">
          <span>${esc(category)}</span>
        </div>
        <div class="cat-item-actions">
          <button type="button" class="x" data-a="startCategoryRename" data-value="${esc(category)}" aria-label="${esc(t('common.rename'))} ${esc(category)}">${esc(t('common.rename'))}</button>
          <button type="button" class="x" data-a="delCategory" data-value="${esc(category)}" aria-label="${esc(t('common.delete'))} ${esc(category)}" ${S.categories.length === 1 ? `disabled title="${esc(t('cat.minOneTitle'))}"` : ''}>${esc(t('common.delete'))}</button>
        </div>
      </div>`;
    })
    .join('');
  h += `</div></section>`;

  // Backup card
  h += `<section class="card"><h2>${esc(t('settings.backupTitle'))}</h2>`;
  if (UI.storageError) {
    h += `<p class="settings-error" role="alert">${esc(t(UI.storageError))}</p>`;
  }
  h += `<p class="mut settings-backup-description">${esc(t('settings.backupDesc'))}</p>`;
  h += `<div class="f settings-backup-actions">`;
  h += `<button type="button" class="g" data-a="exp">${esc(t('settings.exportJson'))}</button>`;
  h += `<button type="button" class="g" data-a="expcsv">${esc(t('settings.exportCsv'))}</button>`;
  h += `<button type="button" class="g" data-a="imp">${esc(t('settings.importJson'))}</button>`;
  h += `<button type="button" class="g" data-a="restore">${esc(t('settings.restoreBackup'))}</button>`;
  h += `</div>`;
  h += `<div class="f danger-zone"><button type="button" class="x danger-text" data-a="clearall">${esc(t('settings.clearAll'))}</button></div>`;
  h += `<input type="file" id="importFile" accept=".json,application/json" hidden>`;
  h += `</section>`;

  // Support card
  h += `<section class="card"><h2>${esc(t('settings.supportTitle'))}</h2>`;
  h += `<p class="mut">${esc(t('settings.supportDesc'))}</p>`;
  h += `<div class="f"><button type="button" class="g" data-a="reportissue">${esc(t('app.reportIssue'))}</button></div>`;
  h += `</section>`;

  return h;
}
