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
