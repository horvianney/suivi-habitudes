import { NEON_AUTH_BASE_URL, NEON_DATA_API_URL, AUTH_STORAGE_KEY } from './config.js';
import { validateData, defaultState } from './schema.js';
import { categoryKey } from './utils.js';

const TABLE_NAME = 'fmind_user_data';
const JWT_REFRESH_BUFFER_MS = 60_000;

let cachedJwt = null; // { jwt: string, expMs: number }
let currentSessionCache = null;
let storageListenerBound = false;
const authListeners = new Set();

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStoredAuth() {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.user || typeof parsed.user !== 'object') return null;
    return {
      token: typeof parsed.token === 'string' && parsed.token ? parsed.token : '',
      user: parsed.user,
    };
  } catch {
    return null;
  }
}

function writeStoredAuth(authObj) {
  const store = getStorage();
  if (!store) return;
  try {
    if (authObj && authObj.user) {
      store.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({
          token: authObj.token || '',
          user: authObj.user,
        })
      );
    } else {
      store.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {}
}

function notifyAuthListeners(session) {
  currentSessionCache = session || null;
  authListeners.forEach(cb => {
    try {
      cb(currentSessionCache);
    } catch {}
  });
}

function ensureStorageListener() {
  if (storageListenerBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return;
  }
  storageListenerBound = true;
  window.addEventListener('storage', event => {
    if (event.key !== AUTH_STORAGE_KEY) return;
    cachedJwt = null;
    const stored = readStoredAuth();
    notifyAuthListeners(stored ? { user: stored.user, token: stored.token, session: null } : null);
  });
}

function setActiveSession(session, { notify = true } = {}) {
  cachedJwt = null;
  if (session && session.user) {
    const normalized = {
      user: session.user,
      token: session.token || session.session?.token || '',
      session: session.session || null,
    };
    writeStoredAuth(normalized);
    if (notify) notifyAuthListeners(normalized);
    else currentSessionCache = normalized;
    return normalized;
  }
  writeStoredAuth(null);
  if (notify) notifyAuthListeners(null);
  else currentSessionCache = null;
  return null;
}

function decodeJwtExpMs(jwt) {
  try {
    const parts = String(jwt || '').split('.');
    if (parts.length !== 3) return 0;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const jsonStr = typeof atob === 'function'
      ? atob(padded)
      : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(jsonStr);
    return typeof payload?.exp === 'number' ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function extractError(data, status) {
  const message =
    (data && typeof data.message === 'string' && data.message) ||
    (data && typeof data.error === 'string' && data.error) ||
    (data && typeof data.error_description === 'string' && data.error_description) ||
    `HTTP ${status}`;
  const code = (data && typeof data.code === 'string' && data.code) || String(status || 'error');
  return { message, code, status };
}

async function authRequest(path, { method = 'GET', body, token } = {}) {
  const stored = readStoredAuth();
  const bearer = token !== undefined ? token : stored?.token || '';
  const headers = {
    Accept: 'application/json',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  const response = await fetch(`${NEON_AUTH_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await parseJsonSafe(response);
  const headerToken = response.headers.get('set-auth-token');
  const nextToken =
    (typeof headerToken === 'string' && headerToken.trim()) ||
    (data && typeof data.token === 'string' && data.token) ||
    (data?.session && typeof data.session.token === 'string' && data.session.token) ||
    '';

  if (response.ok && nextToken && stored && stored.user && data?.user) {
    // Will be persisted by caller via setActiveSession
  } else if (response.ok && nextToken && stored && stored.user && path !== '/sign-out') {
    writeStoredAuth({ token: nextToken, user: stored.user });
  }

  if (!response.ok) {
    return { data: null, error: extractError(data, response.status), status: response.status, token: '' };
  }
  return { data, error: null, status: response.status, token: nextToken || bearer };
}

async function getDataApiJwt(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedJwt && cachedJwt.jwt && cachedJwt.expMs - now > JWT_REFRESH_BUFFER_MS) {
    return { jwt: cachedJwt.jwt, error: null };
  }
  try {
    const res = await authRequest('/token', { method: 'GET' });
    if (res.error || !res.data?.token) {
      return { jwt: '', error: res.error || { message: 'token_unavailable', code: 'no_token', status: res.status } };
    }
    const jwt = res.data.token;
    cachedJwt = {
      jwt,
      expMs: decodeJwtExpMs(jwt) || now + 5 * 60_000,
    };
    return { jwt, error: null };
  } catch {
    return { jwt: '', error: { message: 'network_error', code: 'network_error', status: 0 } };
  }
}

function mergeTombstones(a = {}, b = {}) {
  const out = { ...a };
  Object.entries(b).forEach(([id, ts]) => {
    if (!out[id] || ts > out[id]) out[id] = ts;
  });
  return out;
}

export function mergeStates(localRaw, remoteRaw) {
  const localChecked = validateData(localRaw);
  const remoteChecked = validateData(remoteRaw);
  const local = localChecked.ok ? localChecked.value : defaultState();
  const remote = remoteChecked.ok ? remoteChecked.value : defaultState();

  const deleted = {
    habits: mergeTombstones(local.deleted.habits, remote.deleted.habits),
    acts: mergeTombstones(local.deleted.acts, remote.deleted.acts),
    notes: mergeTombstones(local.deleted.notes, remote.deleted.notes),
  };

  // Merge categories preserving local order then appending unique remote entries
  const seenCats = new Set();
  const categories = [];
  [...local.categories, ...remote.categories].forEach(cat => {
    const key = categoryKey(cat);
    if (!seenCats.has(key)) {
      seenCats.add(key);
      categories.push(cat);
    }
  });

  // Merge category colors (prefer local when both updated, else union)
  const localNewer = (local.updatedAt || 0) >= (remote.updatedAt || 0);
  const categoryColors = localNewer
    ? { ...remote.categoryColors, ...local.categoryColors }
    : { ...local.categoryColors, ...remote.categoryColors };

  // Merge habits by id with tombstone + days union
  const habitsMap = new Map();
  const mergeHabit = h => {
    const tombTs = deleted.habits[h.id] || 0;
    const hTs = h.updatedAt || 0;
    if (tombTs && tombTs >= hTs) return;
    if (!habitsMap.has(h.id)) {
      habitsMap.set(h.id, { ...h, days: { ...h.days } });
      return;
    }
    const existing = habitsMap.get(h.id);
    const mergedDays = { ...existing.days };
    Object.entries(h.days).forEach(([day, val]) => {
      if (val) mergedDays[day] = 1;
    });
    const preferIncoming = (h.updatedAt || 0) > (existing.updatedAt || 0);
    habitsMap.set(h.id, {
      ...(preferIncoming ? h : existing),
      days: mergedDays,
      updatedAt: Math.max(existing.updatedAt || 0, h.updatedAt || 0),
    });
  };
  local.habits.forEach(mergeHabit);
  remote.habits.forEach(mergeHabit);
  const habits = Array.from(habitsMap.values());

  // Merge activities by id with tombstone + LWW
  const actsMap = new Map();
  const mergeAct = a => {
    const tombTs = deleted.acts[a.id] || 0;
    const aTs = a.updatedAt || 0;
    if (tombTs && tombTs >= aTs) return;
    if (!actsMap.has(a.id) || aTs > (actsMap.get(a.id).updatedAt || 0)) {
      actsMap.set(a.id, { ...a });
    }
  };
  local.acts.forEach(mergeAct);
  remote.acts.forEach(mergeAct);
  const acts = Array.from(actsMap.values()).sort((a, b) => a.start - b.start);

  // Merge notes per day with tombstone + prefer newer non-empty
  const notes = {};
  const allNoteDays = new Set([...Object.keys(local.notes), ...Object.keys(remote.notes)]);
  allNoteDays.forEach(day => {
    const tombTs = deleted.notes[day] || 0;
    const refTs = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
    if (tombTs && tombTs >= refTs) return;
    const lNote = local.notes[day] || '';
    const rNote = remote.notes[day] || '';
    if (lNote && !rNote) notes[day] = lNote;
    else if (rNote && !lNote) notes[day] = rNote;
    else if (lNote && rNote) notes[day] = localNewer ? lNote : rNote;
  });

  // Merge goals
  const habitIds = new Set(habits.map(h => h.id));
  const habitGoals = {};
  const rawHabitGoals = localNewer
    ? { ...remote.goals.habits, ...local.goals.habits }
    : { ...local.goals.habits, ...remote.goals.habits };
  Object.entries(rawHabitGoals).forEach(([id, goal]) => {
    if (habitIds.has(id)) habitGoals[id] = goal;
  });

  const catGoals = Object.create(null);
  const rawCatGoals = localNewer
    ? { ...remote.goals.cats, ...local.goals.cats }
    : { ...local.goals.cats, ...remote.goals.cats };
  Object.entries(rawCatGoals).forEach(([cat, goal]) => {
    if (categories.includes(cat)) catGoals[cat] = goal;
  });

  // Merge Pomodoro (prefer higher total completedSessions, else newer state)
  const localPomo = local.pomodoro;
  const remotePomo = remote.pomodoro;
  const pomodoro = (remotePomo.completedSessions > localPomo.completedSessions ||
    (remotePomo.completedSessions === localPomo.completedSessions && !localNewer))
    ? { ...remotePomo }
    : { ...localPomo };

  // Active timer: keep local if running, else remote
  const run = local.run || remote.run || null;

  return {
    categories,
    categoryColors,
    habits,
    acts,
    run,
    goals: { habits: habitGoals, cats: catGoals },
    notes,
    pomodoro,
    deleted,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0, Date.now()),
  };
}

export async function getSession() {
  const stored = readStoredAuth();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return stored ? { user: stored.user, token: stored.token, session: null, offline: true } : null;
  }
  try {
    const res = await authRequest('/get-session', { method: 'GET' });
    if (res.status === 401) {
      setActiveSession(null);
      return null;
    }
    if (res.error) {
      return stored ? { user: stored.user, token: stored.token, session: null, offline: true } : null;
    }
    const user = res.data?.user || null;
    const sessionObj = res.data?.session || null;
    if (!user) {
      setActiveSession(null);
      return null;
    }
    const token = res.token || sessionObj?.token || stored?.token || '';
    return setActiveSession({ user, session: sessionObj, token }, { notify: false });
  } catch {
    return stored ? { user: stored.user, token: stored.token, session: null, offline: true } : null;
  }
}

export function onAuthStateChange(callback) {
  if (typeof callback !== 'function') return () => {};
  ensureStorageListener();
  authListeners.add(callback);
  return () => {
    authListeners.delete(callback);
  };
}

export async function signUpWithEmail({ email, password, name } = {}) {
  const displayName = (name && String(name).trim()) || String(email || '').split('@')[0] || 'F-Mind';
  const res = await authRequest('/sign-up/email', {
    method: 'POST',
    body: {
      email,
      password,
      name: displayName,
      rememberMe: true,
    },
    token: '',
  });
  if (res.error) return { data: null, error: res.error };
  const user = res.data?.user || null;
  const token = res.token || res.data?.token || '';
  const session = user && token ? setActiveSession({ user, token, session: res.data?.session || null }) : null;
  return { data: { user, token, session }, error: null };
}

export async function signInWithEmail({ email, password } = {}) {
  const res = await authRequest('/sign-in/email', {
    method: 'POST',
    body: {
      email,
      password,
      rememberMe: true,
    },
    token: '',
  });
  if (res.error) return { data: null, error: res.error };
  const user = res.data?.user || null;
  const token = res.token || res.data?.token || '';
  const session = user ? setActiveSession({ user, token, session: res.data?.session || null }) : null;
  return { data: { user, token, session }, error: null };
}

export async function sendVerificationOtp(email) {
  const res = await authRequest('/email-otp/send-verification-otp', {
    method: 'POST',
    body: { email, type: 'email-verification' },
    token: '',
  });
  return { data: res.data, error: res.error };
}

export async function verifyEmailOtp({ email, otp } = {}) {
  const res = await authRequest('/email-otp/verify-email', {
    method: 'POST',
    body: { email, otp },
    token: '',
  });
  if (res.error) return { data: null, error: res.error };
  const user = res.data?.user || null;
  const token = res.token || res.data?.token || '';
  const session = user ? setActiveSession({ user, token, session: res.data?.session || null }) : null;
  return { data: { user, token, session }, error: null };
}

export async function requestPasswordReset({ email, redirectTo } = {}) {
  const res = await authRequest('/request-password-reset', {
    method: 'POST',
    body: redirectTo ? { email, redirectTo } : { email },
    token: '',
  });
  return { data: res.data, error: res.error };
}

export async function resetPassword({ newPassword, token } = {}) {
  const body = token ? { newPassword, token } : { newPassword };
  const res = await authRequest('/reset-password', {
    method: 'POST',
    body,
    token: token ? '' : undefined,
  });
  return { data: res.data, error: res.error };
}

export async function signOut() {
  try {
    await authRequest('/sign-out', { method: 'POST', body: {} });
  } catch {}
  setActiveSession(null);
  return { error: null };
}

export async function deleteAccount() {
  let tokenRes = await getDataApiJwt(true);
  if (tokenRes.error || !tokenRes.jwt) {
    return { error: tokenRes.error || new Error('auth_unavailable') };
  }
  try {
    const response = await fetch(`${NEON_DATA_API_URL}/rpc/delete_user_account`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.jwt}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: '{}',
    });
    if (!response.ok) {
      const data = await parseJsonSafe(response);
      return { error: extractError(data, response.status) };
    }
    setActiveSession(null);
    return { error: null };
  } catch {
    return { error: new Error('network_error') };
  }
}

function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    error.status === 404 ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

async function dataApiFetch(path, { method = 'GET', body, headers = {}, jwt }) {
  const reqHeaders = {
    Accept: 'application/json',
    Authorization: `Bearer ${jwt}`,
    ...headers,
  };
  if (body !== undefined && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${NEON_DATA_API_URL}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await parseJsonSafe(response);
  if (!response.ok) {
    return { data: null, error: extractError(data, response.status), status: response.status };
  }
  return { data, error: null, status: response.status };
}

export async function syncWithCloud(localState) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', mergedState: localState, errorCode: '' };
  }

  try {
    const session = await getSession();
    const user = session?.user;
    if (!user?.id) {
      return { status: 'unauthenticated', mergedState: localState, errorCode: '' };
    }

    let tokenRes = await getDataApiJwt(false);
    if (tokenRes.error || !tokenRes.jwt) {
      return {
        status: tokenRes.error?.status === 401 ? 'unauthenticated' : 'error',
        mergedState: localState,
        errorCode: tokenRes.error?.code || 'no_token',
      };
    }

    const selectPath = `/${TABLE_NAME}?select=payload,updated_at&user_id=eq.${encodeURIComponent(user.id)}`;
    let fetchRes = await dataApiFetch(selectPath, { method: 'GET', jwt: tokenRes.jwt });
    if (fetchRes.status === 401) {
      tokenRes = await getDataApiJwt(true);
      if (tokenRes.error || !tokenRes.jwt) {
        return { status: 'unauthenticated', mergedState: localState, errorCode: tokenRes.error?.code || '401' };
      }
      fetchRes = await dataApiFetch(selectPath, { method: 'GET', jwt: tokenRes.jwt });
    }

    if (fetchRes.error) {
      if (isMissingTableError(fetchRes.error)) {
        return { status: 'schema_missing', mergedState: localState, errorCode: fetchRes.error.code || '404' };
      }
      return { status: 'error', mergedState: localState, errorCode: fetchRes.error.code || 'fetch_error' };
    }

    const remoteRow = Array.isArray(fetchRes.data) ? fetchRes.data[0] : fetchRes.data;
    const merged = remoteRow && remoteRow.payload
      ? mergeStates(localState, remoteRow.payload)
      : { ...localState, updatedAt: localState.updatedAt || Date.now() };

    const upsertRes = await dataApiFetch(`/${TABLE_NAME}?on_conflict=user_id`, {
      method: 'POST',
      jwt: tokenRes.jwt,
      headers: {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: {
        user_id: user.id,
        schema_version: 2,
        payload: merged,
        updated_at: new Date(merged.updatedAt || Date.now()).toISOString(),
      },
    });

    if (upsertRes.error) {
      if (isMissingTableError(upsertRes.error)) {
        return { status: 'schema_missing', mergedState: localState, errorCode: upsertRes.error.code || '404' };
      }
      return { status: 'error', mergedState: localState, errorCode: upsertRes.error.code || 'upsert_error' };
    }

    return { status: 'ok', mergedState: merged, errorCode: '', syncedAt: Date.now() };
  } catch {
    return { status: 'error', mergedState: localState, errorCode: 'network_error' };
  }
}
