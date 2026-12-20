import { APP_VERSION, SUPPORT_EMAIL, SUPPORT_WHATSAPP } from './config.js';
import { t } from './i18n.js';

let activeModalCleanup = null;

function ensureRoot(id, className) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    if (className) el.className = className;
    document.body.appendChild(el);
  }
  return el;
}

export function closeActiveModal() {
  if (activeModalCleanup) {
    const fn = activeModalCleanup;
    activeModalCleanup = null;
    fn();
  }
}

export function openConfirmModal({
  title,
  message,
  confirmText = t('common.confirm'),
  cancelText = t('common.cancel'),
  danger = false,
}) {
  closeActiveModal();
  const root = ensureRoot('modalRoot', 'modal-root');
  const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  return new Promise(resolve => {
    let settled = false;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const dialog = document.createElement('div');
    dialog.className = 'modal-dialog';
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'modalTitle');
    dialog.setAttribute('aria-describedby', 'modalDesc');

    const titleEl = document.createElement('h2');
    titleEl.id = 'modalTitle';
    titleEl.textContent = title;

    const descEl = document.createElement('p');
    descEl.id = 'modalDesc';
    descEl.className = 'mut';
    descEl.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'modal-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'g';
    cancelBtn.textContent = cancelText;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    if (danger) confirmBtn.className = 'stop';
    confirmBtn.textContent = confirmText;

    actions.append(cancelBtn, confirmBtn);
    dialog.append(titleEl, descEl, actions);
    backdrop.appendChild(dialog);
    root.replaceChildren(backdrop);

    const finish = result => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown, true);
      backdrop.remove();
      activeModalCleanup = null;
      if (prevFocused && prevFocused.isConnected) prevFocused.focus();
      resolve(result);
    };

    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      } else if (e.key === 'Tab') {
        const focusables = [cancelBtn, confirmBtn];
        const idx = focusables.indexOf(document.activeElement);
        e.preventDefault();
        if (e.shiftKey) {
          focusables[(idx <= 0 ? focusables.length : idx) - 1].focus();
        } else {
          focusables[(idx + 1) % focusables.length].focus();
        }
      }
    };

    activeModalCleanup = () => finish(false);
    document.addEventListener('keydown', onKeyDown, true);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) finish(false);
    });
    cancelBtn.addEventListener('click', () => finish(false));
    confirmBtn.addEventListener('click', () => finish(true));
    cancelBtn.focus();
  });
}

export function showToast(message, { type = 'info', actionLabel = '', onAction = null, durationMs = 4500 } = {}) {
  const root = ensureRoot('toastRoot', 'toast-root');
  root.setAttribute('aria-live', 'polite');

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(text);

  let timer = null;
  const dismiss = () => {
    if (timer) clearTimeout(timer);
    toast.remove();
  };

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      dismiss();
    });
    toast.appendChild(btn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', t('common.close'));
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', dismiss);
  toast.appendChild(closeBtn);

  root.appendChild(toast);
  while (root.children.length > 3) {
    root.firstElementChild.remove();
  }
  timer = setTimeout(dismiss, durationMs);
  return dismiss;
}

export function buildIssueReport({
  category = 'Bug / Erreur',
  description = '',
  includeDiagnostics = true,
  diagnostics = {},
} = {}) {
  const cleanCategory = String(category || 'Bug').trim();
  const cleanDescription = String(description || '').trim();
  const subject = `[F-Mind] ${cleanCategory}`;
  const lines = [cleanDescription];

  if (includeDiagnostics) {
    const diagLines = [];
    const version = diagnostics.appVersion || APP_VERSION;
    if (version) diagLines.push(`Version: ${version}`);
    if (diagnostics.tab) diagLines.push(`Tab: ${diagnostics.tab}`);
    if (diagnostics.lang) diagLines.push(`Language: ${diagnostics.lang}`);
    if (diagnostics.theme) diagLines.push(`Theme: ${diagnostics.theme}`);
    if (typeof diagnostics.online === 'boolean') diagLines.push(`Online: ${diagnostics.online}`);
    if (diagnostics.viewport) diagLines.push(`Viewport: ${diagnostics.viewport}`);
    if (diagnostics.userAgent) diagLines.push(`Browser: ${diagnostics.userAgent}`);
    if (diagLines.length) {
      lines.push('', '---', ...diagLines);
    }
  }

  return {
    subject,
    body: lines.join('\n'),
  };
}

export function openReportModal({ diagnostics = {} } = {}) {
  closeActiveModal();
  const root = ensureRoot('modalRoot', 'modal-root');
  const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  return new Promise(resolve => {
    let settled = false;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const dialog = document.createElement('div');
    dialog.className = 'modal-dialog report-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'reportModalTitle');
    dialog.setAttribute('aria-describedby', 'reportModalDesc');

    const titleEl = document.createElement('h2');
    titleEl.id = 'reportModalTitle';
    titleEl.textContent = t('report.title');

    const descEl = document.createElement('p');
    descEl.id = 'reportModalDesc';
    descEl.className = 'mut';
    descEl.textContent = t('report.subtitle');

    const catField = document.createElement('div');
    catField.className = 'report-field';
    const catLabel = document.createElement('label');
    catLabel.setAttribute('for', 'reportCategory');
    catLabel.textContent = t('report.catLabel');
    const catSelect = document.createElement('select');
    catSelect.id = 'reportCategory';
    [
      t('report.catBug'),
      t('report.catSync'),
      t('report.catUi'),
      t('report.catIdea'),
    ].forEach(label => {
      const opt = document.createElement('option');
      opt.value = label;
      opt.textContent = label;
      catSelect.appendChild(opt);
    });
    catField.append(catLabel, catSelect);

    const textField = document.createElement('div');
    textField.className = 'report-field';
    const textLabel = document.createElement('label');
    textLabel.setAttribute('for', 'reportDesc');
    textLabel.textContent = t('report.descLabel');
    const textarea = document.createElement('textarea');
    textarea.id = 'reportDesc';
    textarea.rows = 4;
    textarea.maxLength = 2000;
    textarea.placeholder = t('report.descPlaceholder');
    const errEl = document.createElement('p');
    errEl.id = 'reportError';
    errEl.className = 'settings-error';
    errEl.setAttribute('role', 'alert');
    errEl.hidden = true;
    textField.append(textLabel, textarea, errEl);

    const diagWrap = document.createElement('label');
    diagWrap.className = 'report-check';
    const diagCheck = document.createElement('input');
    diagCheck.type = 'checkbox';
    diagCheck.id = 'reportDiag';
    diagCheck.checked = true;
    const diagText = document.createElement('span');
    diagText.textContent = t('report.diagLabel');
    diagWrap.append(diagCheck, diagText);

    const actions = document.createElement('div');
    actions.className = 'report-actions';

    const emailBtn = document.createElement('button');
    emailBtn.type = 'button';
    emailBtn.textContent = t('report.sendEmail');

    const waBtn = document.createElement('button');
    waBtn.type = 'button';
    waBtn.className = 'g';
    waBtn.textContent = t('report.sendWhatsapp');

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'g';
    copyBtn.textContent = t('report.copy');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'x';
    closeBtn.textContent = t('common.close');

    actions.append(emailBtn, waBtn, copyBtn, closeBtn);
    dialog.append(titleEl, descEl, catField, textField, diagWrap, actions);
    backdrop.appendChild(dialog);
    root.replaceChildren(backdrop);

    const focusables = [catSelect, textarea, diagCheck, emailBtn, waBtn, copyBtn, closeBtn];

    const finish = result => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown, true);
      backdrop.remove();
      activeModalCleanup = null;
      if (prevFocused && prevFocused.isConnected) prevFocused.focus();
      resolve(result);
    };

    const getValidatedReport = () => {
      const desc = textarea.value.trim();
      if (!desc) {
        errEl.textContent = t('report.descRequired');
        errEl.hidden = false;
        textarea.focus();
        return null;
      }
      errEl.hidden = true;
      return buildIssueReport({
        category: catSelect.value,
        description: desc,
        includeDiagnostics: diagCheck.checked,
        diagnostics,
      });
    };

    textarea.addEventListener('input', () => {
      if (!errEl.hidden && textarea.value.trim()) errEl.hidden = true;
    });

    emailBtn.addEventListener('click', () => {
      const report = getValidatedReport();
      if (!report) return;
      const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(report.subject)}&body=${encodeURIComponent(report.body)}`;
      window.location.href = mailto;
      finish('email');
    });

    waBtn.addEventListener('click', () => {
      const report = getValidatedReport();
      if (!report) return;
      const url = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`${report.subject}\n\n${report.body}`)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      finish('whatsapp');
    });

    copyBtn.addEventListener('click', async () => {
      const report = getValidatedReport();
      if (!report) return;
      const fullText = `${report.subject}\n\n${report.body}`;
      try {
        await navigator.clipboard.writeText(fullText);
        showToast(t('report.copied'), { type: 'ok' });
        finish('copy');
      } catch {
        showToast(t('report.copyError'), { type: 'error' });
      }
    });

    closeBtn.addEventListener('click', () => finish(false));

    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      } else if (e.key === 'Tab') {
        const idx = focusables.indexOf(document.activeElement);
        e.preventDefault();
        if (e.shiftKey) {
          focusables[(idx <= 0 ? focusables.length : idx) - 1].focus();
        } else {
          focusables[(idx + 1) % focusables.length].focus();
        }
      }
    };

    activeModalCleanup = () => finish(false);
    document.addEventListener('keydown', onKeyDown, true);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) finish(false);
    });
    textarea.focus();
  });
}
