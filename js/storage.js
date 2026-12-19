import { STORAGE_KEY, BACKUP_KEY, IDB_NAME, IDB_VERSION, IDB_STORE } from './config.js';
import { defaultState, validateData, migrateLegacyCategories } from './schema.js';

export function safeGet(storage, key) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSet(storage, key, value) {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(storage, key) {
  try {
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function getLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function openIdb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('indexeddb_unavailable'));
      return;
    }
    const req = globalThis.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('indexeddb_open_error'));
  });
}

export async function idbSet(key, value) {
  try {
    const db = await openIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function idbGet(key) {
  try {
    const db = await openIdb();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return null;
  }
}

export async function idbDelete(key) {
  try {
    const db = await openIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export function loadStateFromLocal(storage = getLocalStorage()) {
  const raw = safeGet(storage, STORAGE_KEY);
  if (!raw) {
    return { state: defaultState(), storageError: '', migrated: false };
  }
  try {
    const parsed = JSON.parse(raw);
    const checked = validateData(parsed);
    if (!checked.ok) {
      throw new Error(checked.errors.join(', '));
    }
    const state = checked.value;
    const migrated = migrateLegacyCategories(state, parsed.categories);
    return { state, storageError: '', migrated };
  } catch {
    const backupRaw = safeGet(storage, BACKUP_KEY);
    if (backupRaw) {
      try {
        const parsedBackup = JSON.parse(backupRaw);
        const checkedBackup = validateData(parsedBackup);
        if (checkedBackup.ok) {
          return {
            state: checkedBackup.value,
            storageError: 'err.corruptRecovered',
            migrated: false,
          };
        }
      } catch {}
    }
    return {
      state: defaultState(),
      storageError: 'err.corruptUnrecovered',
      migrated: false,
    };
  }
}

export async function hydrateFromIndexedDB(currentState, storage = getLocalStorage()) {
  const hasLocal = Boolean(safeGet(storage, STORAGE_KEY));
  if (hasLocal) return null;
  const cached = await idbGet(STORAGE_KEY);
  if (!cached) return null;
  try {
    const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached;
    const checked = validateData(parsed);
    if (!checked.ok) return null;
    const hasContent =
      checked.value.habits.length > 0 ||
      checked.value.acts.length > 0 ||
      Object.keys(checked.value.notes).length > 0;
    const localEmpty =
      currentState.habits.length === 0 &&
      currentState.acts.length === 0 &&
      Object.keys(currentState.notes).length === 0;
    if (hasContent && localEmpty) {
      safeSet(storage, STORAGE_KEY, JSON.stringify(checked.value));
      return checked.value;
    }
  } catch {}
  return null;
}

export function saveStateToLocal(state, storage = getLocalStorage()) {
  try {
    if (!storage) return { ok: false, errorKey: 'err.storageWrite' };
    const nextRaw = JSON.stringify(state);
    const currentRaw = safeGet(storage, STORAGE_KEY);
    // Only snapshot current state into backup when data genuinely changed
    if (currentRaw && currentRaw !== nextRaw) {
      try {
        const checked = validateData(JSON.parse(currentRaw));
        if (checked.ok) {
          safeSet(storage, BACKUP_KEY, currentRaw);
        }
      } catch {}
    }
    storage.setItem(STORAGE_KEY, nextRaw);
    void idbSet(STORAGE_KEY, nextRaw);
    return { ok: true, errorKey: '' };
  } catch {
    return { ok: false, errorKey: 'err.storageWrite' };
  }
}

export function restoreBackupFromLocal(storage = getLocalStorage()) {
  const backupRaw = safeGet(storage, BACKUP_KEY);
  if (!backupRaw) return { ok: false, errorKey: 'err.noBackup', state: null };
  try {
    const checked = validateData(JSON.parse(backupRaw));
    if (!checked.ok) {
      return { ok: false, errorKey: 'err.invalidBackup', details: checked.errors, state: null };
    }
    return { ok: true, errorKey: '', state: checked.value };
  } catch {
    return { ok: false, errorKey: 'err.unreadableBackup', state: null };
  }
}

export function clearAllLocalData(storage = getLocalStorage()) {
  safeRemove(storage, STORAGE_KEY);
  safeRemove(storage, BACKUP_KEY);
  void idbDelete(STORAGE_KEY);
  return defaultState();
}
