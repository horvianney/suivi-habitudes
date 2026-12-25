import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeStates, syncWithCloud } from '../js/neon-sync.js';
import { setupServiceWorkerUpdates } from '../js/sw-update.js';
import { buildIssueReport } from '../js/ui-feedback.js';
import { defaultState } from '../js/schema.js';
import { DICT } from '../js/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

describe('sync, i18n, and static link integrity', () => {
  it('mergeStates merges habits with days union, honors tombstones, and merges notes/activities', () => {
    const local = defaultState();
    local.updatedAt = 200;
    local.habits.push({
      id: 'h1',
      name: 'Read 20m',
      days: { '2026-12-18': 1 },
      goal: 5,
      archived: false,
      updatedAt: 200,
    });
    local.habits.push({
      id: 'h_deleted',
      name: 'Old',
      days: {},
      goal: 7,
      archived: false,
      updatedAt: 100,
    });
    local.deleted.habits.h_deleted = 150;
    local.acts.push({ id: 'a1', label: 'Local edit', cat: 'Code', start: 1000, end: 5000, updatedAt: 300 });
    local.notes['2026-12-19'] = 'Today note';

    const remote = defaultState();
    remote.updatedAt = 180;
    remote.habits.push({
      id: 'h1',
      name: 'Read',
      days: { '2026-12-17': 1, '2026-12-18': 1 },
      goal: 4,
      archived: false,
      updatedAt: 150,
    });
    remote.habits.push({
      id: 'h_deleted',
      name: 'Old',
      days: {},
      goal: 7,
      archived: false,
      updatedAt: 100,
    });
    remote.acts.push({ id: 'a1', label: 'Stale remote', cat: 'Code', start: 1000, end: 4000, updatedAt: 120 });
    remote.acts.push({ id: 'a2', label: 'Remote only', cat: 'Business', start: 6000, end: 9000, updatedAt: 180 });
    remote.notes['2026-12-18'] = 'Yesterday note';

    const merged = mergeStates(local, remote);
    assert.equal(merged.habits.length, 1);
    assert.equal(merged.habits[0].name, 'Read 20m');
    assert.equal(merged.habits[0].days['2026-12-17'], 1);
    assert.equal(merged.habits[0].days['2026-12-18'], 1);
    assert.equal(merged.acts.length, 2);
    assert.equal(merged.acts.find(a => a.id === 'a1').label, 'Local edit');
    assert.equal(merged.acts.find(a => a.id === 'a2').label, 'Remote only');
    assert.equal(merged.notes['2026-12-18'], 'Yesterday note');
    assert.equal(merged.notes['2026-12-19'], 'Today note');
  });

  it('DICT.fr and DICT.en have 100% identical key sets', () => {
    const frKeys = Object.keys(DICT.fr).sort();
    const enKeys = Object.keys(DICT.en).sort();
    assert.deepEqual(frKeys, enKeys);
  });

  it('all relative local references in HTML pages, manifest, and service-worker exist on disk', () => {
    const htmlFiles = [
      'index.html',
      'app.html',
      'auth.html',
      'cgu.html',
      'politique-confidentialite.html',
      'Suivi _ habitudes et activités.html',
    ];
    for (const file of htmlFiles) {
      const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
      const regex = /(?:href|src|srcset)="\.\/([^"#?]+)"/g;
      let match;
      while ((match = regex.exec(content)) !== null) {
        const rel = decodeURIComponent(match[1]);
        const target = path.join(ROOT, rel);
        assert.ok(fs.existsSync(target), `Missing target "${rel}" referenced from ${file}`);
      }
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    const checkRel = (p, ctx) => {
      const clean = decodeURIComponent(String(p).replace(/^\.\//, '').split('#')[0].split('?')[0]);
      if (!clean) return;
      assert.ok(fs.existsSync(path.join(ROOT, clean)), `Missing "${clean}" referenced in ${ctx}`);
    };
    checkRel(manifest.start_url, 'manifest.start_url');
    manifest.icons.forEach((ic, i) => checkRel(ic.src, `manifest.icons[${i}]`));
    manifest.shortcuts.forEach((sc, i) => checkRel(sc.url, `manifest.shortcuts[${i}]`));

    const swContent = fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8');
    const swPaths = [...swContent.matchAll(/'(\.\/[^']+)'/g)].map(m => m[1]);
    assert.ok(swPaths.length > 10, 'Expected CORE_ASSETS paths in service-worker.js');
    swPaths.forEach(p => checkRel(p, 'service-worker.js'));
  });

  it('no legacy supabase.co or vendor/supabase.js references remain in HTML/JS files', () => {
    const filesToCheck = [
      'index.html',
      'app.html',
      'auth.html',
      'cgu.html',
      'politique-confidentialite.html',
      'service-worker.js',
      ...fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => path.join('js', f)),
      ...fs.readdirSync(path.join(ROOT, 'js', 'views')).filter(f => f.endsWith('.js')).map(f => path.join('js', 'views', f)),
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!content.includes('supabase.co'), `Unexpected supabase.co reference in ${rel}`);
      assert.ok(!content.includes('vendor/supabase.js'), `Unexpected vendor/supabase.js reference in ${rel}`);
    }
  });

  it('syncWithCloud returns offline when navigator.onLine is false and unauthenticated when signed out', async () => {
    const state = defaultState();
    const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const prevFetch = globalThis.fetch;
    try {
      Object.defineProperty(globalThis, 'navigator', {
        value: { onLine: false },
        configurable: true,
      });
      const offlineRes = await syncWithCloud(state);
      assert.equal(offlineRes.status, 'offline');
      assert.equal(offlineRes.mergedState, state);

      Object.defineProperty(globalThis, 'navigator', {
        value: { onLine: true },
        configurable: true,
      });
      globalThis.fetch = async () => new Response(JSON.stringify(null), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
      const unauthRes = await syncWithCloud(state);
      assert.equal(unauthRes.status, 'unauthenticated');
      assert.equal(unauthRes.mergedState, state);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
      else delete globalThis.navigator;
    }
  });

  it('setupServiceWorkerUpdates skips prompt on initial install and reloads once on user-approved update', async () => {
    const createTarget = () => {
      const map = new Map();
      return {
        addEventListener: (ev, fn) => {
          if (!map.has(ev)) map.set(ev, new Set());
          map.get(ev).add(fn);
        },
        removeEventListener: (ev, fn) => map.get(ev)?.delete(fn),
        emit: ev => map.get(ev)?.forEach(fn => fn()),
      };
    };

    // 1. Initial install (no active controller yet) -> must NOT prompt
    const firstSw = {
      ...createTarget(),
      controller: null,
      ready: Promise.resolve(),
      register: async () => ({
        ...createTarget(),
        waiting: { postMessage: () => {} },
        installing: null,
      }),
    };
    let firstPrompted = false;
    const h1 = setupServiceWorkerUpdates({
      swContainer: firstSw,
      win: { isSecureContext: true, location: { reload: () => {} }, addEventListener: () => {}, removeEventListener: () => {} },
      doc: { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' },
      checkIntervalMs: 0,
      onUpdateReady: () => { firstPrompted = true; },
    });
    await h1.ready;
    assert.equal(firstPrompted, false);
    h1.dispose();

    // 2. Subsequent update (controller exists + waiting worker) -> prompt, post SKIP_WAITING, reload once
    const messages = [];
    let reloads = 0;
    let flushed = false;
    let capturedApply = null;
    const waitingWorker = { postMessage: msg => messages.push(msg) };
    const nextSw = {
      ...createTarget(),
      controller: { state: 'activated' },
      ready: Promise.resolve(),
      register: async () => ({
        ...createTarget(),
        waiting: waitingWorker,
        installing: null,
      }),
    };
    const h2 = setupServiceWorkerUpdates({
      swContainer: nextSw,
      win: { isSecureContext: true, location: { reload: () => { reloads++; } }, addEventListener: () => {}, removeEventListener: () => {} },
      doc: { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' },
      checkIntervalMs: 0,
      onBeforeReload: () => { flushed = true; },
      onUpdateReady: apply => { capturedApply = apply; },
    });
    await h2.ready;
    assert.equal(typeof capturedApply, 'function');
    // Unrequested controllerchange must not reload
    nextSw.emit('controllerchange');
    assert.equal(reloads, 0);
    // User clicks Update
    capturedApply();
    assert.equal(flushed, true);
    assert.deepEqual(messages, [{ type: 'SKIP_WAITING' }]);
    // Now controllerchange fires -> reload exactly once
    nextSw.emit('controllerchange');
    nextSw.emit('controllerchange');
    assert.equal(reloads, 1);
    h2.dispose();
  });

  it('service-worker.js uses controlled SKIP_WAITING instead of unconditional skipWaiting on install', () => {
    const swContent = fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8');
    const installBlock = swContent.match(/addEventListener\('install'[\s\S]*?\}\);/);
    assert.ok(installBlock, 'Expected install listener in service-worker.js');
    assert.ok(!installBlock[0].includes('skipWaiting'), 'install must not call skipWaiting unconditionally');
    assert.ok(swContent.includes("'SKIP_WAITING'"), 'Expected SKIP_WAITING message handler');
  });

  it('buildIssueReport formats subject, body, optional diagnostics, and omits personal data', () => {
    const withDiag = buildIssueReport({
      category: 'Bug / Erreur',
      description: '  Timer froze on resume  ',
      includeDiagnostics: true,
      diagnostics: {
        appVersion: '2.0.0',
        tab: 'today',
        lang: 'fr',
        theme: 'dark',
        online: true,
        viewport: '1280x800',
        userAgent: 'TestBrowser/1.0',
        habits: ['Secret Habit'],
        email: 'private@example.com',
      },
    });
    assert.equal(withDiag.subject, '[F-Mind] Bug / Erreur');
    assert.ok(withDiag.body.startsWith('Timer froze on resume'));
    assert.ok(withDiag.body.includes('Version: 2.0.0'));
    assert.ok(withDiag.body.includes('Tab: today'));
    assert.ok(withDiag.body.includes('Language: fr'));
    assert.ok(withDiag.body.includes('Theme: dark'));
    assert.ok(withDiag.body.includes('Online: true'));
    assert.ok(withDiag.body.includes('Viewport: 1280x800'));
    assert.ok(withDiag.body.includes('Browser: TestBrowser/1.0'));
    assert.ok(!withDiag.body.includes('Secret Habit'));
    assert.ok(!withDiag.body.includes('private@example.com'));

    const withoutDiag = buildIssueReport({
      category: 'Idée',
      description: 'Add weekly summary',
      includeDiagnostics: false,
      diagnostics: { appVersion: '2.0.0', tab: 'stats', userAgent: 'TestBrowser/1.0' },
    });
    assert.equal(withoutDiag.subject, '[F-Mind] Idée');
    assert.equal(withoutDiag.body, 'Add weekly summary');
  });

  it('neon-sync.js never persists session tokens in localStorage', () => {
    const syncContent = fs.readFileSync(path.join(ROOT, 'js', 'neon-sync.js'), 'utf8');
    const writeBlock = syncContent.match(/function writeStoredAuth[\s\S]*?\n\}/);
    assert.ok(writeBlock, 'Expected writeStoredAuth in js/neon-sync.js');
    assert.ok(!writeBlock[0].includes('token'), 'writeStoredAuth must not persist tokens in localStorage');
  });
});
