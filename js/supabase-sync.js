import { SUPABASE_URL, SUPABASE_KEY, AUTH_STORAGE_KEY } from './config.js';
import { validateData, defaultState } from './schema.js';
import { categoryKey } from './utils.js';

const TABLE_NAME = 'fmind_user_data';

let clientInstance = null;

export function getSupabaseClient() {
  if (clientInstance) return clientInstance;
  if (!globalThis.supabase || typeof globalThis.supabase.createClient !== 'function') {
    return null;
  }
  clientInstance = globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: AUTH_STORAGE_KEY,
    },
  });
  return clientInstance;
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
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) return null;
    return data?.session ?? null;
  } catch {
    return null;
  }
}

export function onAuthStateChange(callback) {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => {
    data?.subscription?.unsubscribe();
  };
}

export async function signOut() {
  const sb = getSupabaseClient();
  if (!sb) return { error: null };
  return sb.auth.signOut();
}

export async function deleteAccount() {
  const sb = getSupabaseClient();
  if (!sb) return { error: new Error('supabase_unavailable') };
  const { error } = await sb.rpc('delete_user_account');
  if (!error) {
    try { await sb.auth.signOut(); } catch {}
  }
  return { error };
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

export async function syncWithCloud(localState) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', mergedState: localState, errorCode: '' };
  }
  const sb = getSupabaseClient();
  if (!sb) return { status: 'error', mergedState: localState, errorCode: 'no_client' };

  try {
    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return { status: 'unauthenticated', mergedState: localState, errorCode: '' };

    const { data: remoteRow, error: fetchError } = await sb
      .from(TABLE_NAME)
      .select('payload, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (fetchError) {
      if (isMissingTableError(fetchError)) {
        return { status: 'schema_missing', mergedState: localState, errorCode: fetchError.code || '404' };
      }
      return { status: 'error', mergedState: localState, errorCode: fetchError.code || 'fetch_error' };
    }

    const merged = remoteRow && remoteRow.payload
      ? mergeStates(localState, remoteRow.payload)
      : { ...localState, updatedAt: localState.updatedAt || Date.now() };

    const { error: upsertError } = await sb
      .from(TABLE_NAME)
      .upsert(
        {
          user_id: user.id,
          schema_version: 2,
          payload: merged,
          updated_at: new Date(merged.updatedAt || Date.now()).toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (upsertError) {
      if (isMissingTableError(upsertError)) {
        return { status: 'schema_missing', mergedState: localState, errorCode: upsertError.code || '404' };
      }
      return { status: 'error', mergedState: localState, errorCode: upsertError.code || 'upsert_error' };
    }

    return { status: 'ok', mergedState: merged, errorCode: '', syncedAt: Date.now() };
  } catch {
    return { status: 'error', mergedState: localState, errorCode: 'network_error' };
  }
}
