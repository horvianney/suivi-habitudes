import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, BACKUP_KEY } from '../js/config.js';
import { defaultState } from '../js/schema.js';
import { saveStateToLocal, loadStateFromLocal, restoreBackupFromLocal } from '../js/storage.js';

function createMockStorage(throwOnSet = false) {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (throwOnSet) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem: k => { map.delete(k); },
  };
}

describe('storage', () => {
  it('saves backup only when state genuinely changes (never overwrites backup on identical save)', () => {
    const store = createMockStorage();
    const s1 = defaultState();
    s1.habits.push({ id: 'h1', name: 'Read', days: {}, goal: 5, archived: false, updatedAt: 1 });
    saveStateToLocal(s1, store);

    // Simulate user deleting habit h1
    const s2 = defaultState();
    saveStateToLocal(s2, store);

    const backupAfterDelete = JSON.parse(store.getItem(BACKUP_KEY));
    assert.equal(backupAfterDelete.habits.length, 1);
    assert.equal(backupAfterDelete.habits[0].id, 'h1');

    // Repeated non-mutating saves of identical state MUST NOT overwrite backup!
    saveStateToLocal(s2, store);
    saveStateToLocal(s2, store);
    const restored = restoreBackupFromLocal(store);
    assert.equal(restored.ok, true);
    assert.equal(restored.state.habits.length, 1);
    assert.equal(restored.state.habits[0].name, 'Read');
  });

  it('recovers from backup when primary storage is corrupted', () => {
    const store = createMockStorage();
    const valid = defaultState();
    valid.habits.push({ id: 'h42', name: 'Run', days: {}, goal: 3, archived: false, updatedAt: 1 });
    store.setItem(BACKUP_KEY, JSON.stringify(valid));
    store.setItem(STORAGE_KEY, '{corrupt json');

    const loaded = loadStateFromLocal(store);
    assert.equal(loaded.storageError, 'err.corruptRecovered');
    assert.equal(loaded.state.habits[0].name, 'Run');
  });

  it('handles storage write failures gracefully without throwing', () => {
    const failing = createMockStorage(true);
    const res = saveStateToLocal(defaultState(), failing);
    assert.equal(res.ok, false);
    assert.equal(res.errorKey, 'err.storageWrite');
  });
});
