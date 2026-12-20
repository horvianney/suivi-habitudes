const UPDATE_COPY = {
  fr: {
    message: 'Nouvelle mise à jour disponible',
    action: 'Mettre à jour',
    updating: 'Mise à jour…',
    close: 'Fermer',
  },
  en: {
    message: 'New update available',
    action: 'Update',
    updating: 'Updating…',
    close: 'Close',
  },
};

function getUpdateCopy(doc) {
  const htmlLang = (doc?.documentElement?.lang || '').toLowerCase();
  if (htmlLang.startsWith('en')) return UPDATE_COPY.en;
  if (htmlLang.startsWith('fr')) return UPDATE_COPY.fr;
  try {
    const saved = globalThis.localStorage?.getItem('fmind.lang');
    if (saved === 'en') return UPDATE_COPY.en;
    if (saved === 'fr') return UPDATE_COPY.fr;
  } catch {}
  return UPDATE_COPY.fr;
}

export function showUpdateBanner(applyUpdate, doc = globalThis.document) {
  if (!doc || !doc.body) return null;
  const existing = doc.getElementById('swUpdateBanner');
  if (existing) return existing;

  const copy = getUpdateCopy(doc);
  const banner = doc.createElement('div');
  banner.id = 'swUpdateBanner';
  banner.className = 'sw-update-banner';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');

  const iconWrap = doc.createElement('span');
  iconWrap.className = 'sw-update-icon';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>';

  const text = doc.createElement('span');
  text.className = 'sw-update-text';
  text.textContent = copy.message;

  const updateBtn = doc.createElement('button');
  updateBtn.type = 'button';
  updateBtn.className = 'sw-update-btn';
  updateBtn.textContent = copy.action;
  updateBtn.addEventListener('click', () => {
    updateBtn.disabled = true;
    updateBtn.textContent = copy.updating;
    applyUpdate();
  });

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sw-update-close';
  closeBtn.setAttribute('aria-label', copy.close);
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => {
    banner.remove();
  });

  banner.append(iconWrap, text, updateBtn, closeBtn);
  doc.body.appendChild(banner);
  return banner;
}

export function setupServiceWorkerUpdates({
  swContainer,
  doc,
  win,
  swUrl = './service-worker.js',
  onUpdateReady,
  onReady,
  onError,
  onInsecure,
  onBeforeReload,
  checkIntervalMs = 30 * 60 * 1000,
} = {}) {
  if (!win?.isSecureContext || !swContainer || typeof swContainer.register !== 'function') {
    onInsecure?.();
    return { ready: Promise.resolve(null), dispose: () => {} };
  }

  let userRequestedReload = false;
  let reloading = false;
  let disposed = false;
  let intervalId = null;
  let currentRegistration = null;
  const notifiedWorkers = new WeakSet();
  const cleanups = [];

  const handleControllerChange = () => {
    if (userRequestedReload && !reloading) {
      reloading = true;
      win.location?.reload?.();
    }
  };

  if (typeof swContainer.addEventListener === 'function') {
    swContainer.addEventListener('controllerchange', handleControllerChange);
    cleanups.push(() => swContainer.removeEventListener?.('controllerchange', handleControllerChange));
  }

  const notifyUpdate = worker => {
    if (disposed || !worker || !swContainer.controller || notifiedWorkers.has(worker)) return;
    notifiedWorkers.add(worker);
    const applyUpdate = () => {
      userRequestedReload = true;
      try {
        onBeforeReload?.();
      } catch {}
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
    if (typeof onUpdateReady === 'function') {
      onUpdateReady(applyUpdate, worker);
    } else {
      showUpdateBanner(applyUpdate, doc);
    }
  };

  const watchInstalling = worker => {
    if (!worker || typeof worker.addEventListener !== 'function') return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && swContainer.controller) {
        notifyUpdate(worker);
      }
    });
  };

  const checkForUpdate = () => {
    if (disposed || !currentRegistration || typeof currentRegistration.update !== 'function') return;
    Promise.resolve(currentRegistration.update()).catch(() => {});
  };

  const ready = Promise.resolve()
    .then(() => swContainer.register(swUrl))
    .then(registration => {
      if (disposed || !registration) return registration;
      currentRegistration = registration;

      if (registration.waiting && swContainer.controller) {
        notifyUpdate(registration.waiting);
      }

      if (registration.installing) {
        watchInstalling(registration.installing);
      }

      if (typeof registration.addEventListener === 'function') {
        const handleUpdateFound = () => {
          watchInstalling(registration.installing);
        };
        registration.addEventListener('updatefound', handleUpdateFound);
        cleanups.push(() => registration.removeEventListener?.('updatefound', handleUpdateFound));
      }

      if (doc && typeof doc.addEventListener === 'function') {
        const handleVisibility = () => {
          if (doc.visibilityState === 'visible') checkForUpdate();
        };
        doc.addEventListener('visibilitychange', handleVisibility);
        cleanups.push(() => doc.removeEventListener?.('visibilitychange', handleVisibility));
      }

      if (win && typeof win.addEventListener === 'function') {
        win.addEventListener('online', checkForUpdate);
        cleanups.push(() => win.removeEventListener?.('online', checkForUpdate));
      }

      if (checkIntervalMs > 0 && typeof win?.setInterval === 'function') {
        intervalId = win.setInterval(checkForUpdate, checkIntervalMs);
        cleanups.push(() => win.clearInterval?.(intervalId));
      }

      if (swContainer.ready && typeof swContainer.ready.then === 'function') {
        swContainer.ready.then(() => {
          if (!disposed) onReady?.(registration);
        }).catch(() => {});
      } else {
        onReady?.(registration);
      }

      return registration;
    })
    .catch(err => {
      if (!disposed) onError?.(err);
      return null;
    });

  return {
    ready,
    checkForUpdate,
    dispose: () => {
      disposed = true;
      cleanups.splice(0).forEach(fn => fn());
    },
  };
}

export function registerAppServiceWorker({ onReady, onError, onInsecure, onBeforeReload } = {}) {
  return setupServiceWorkerUpdates({
    swContainer: typeof navigator !== 'undefined' ? navigator.serviceWorker : null,
    doc: typeof document !== 'undefined' ? document : null,
    win: typeof window !== 'undefined' ? window : null,
    onReady,
    onError,
    onInsecure,
    onBeforeReload,
  });
}
