import { SUPABASE_URL, SUPABASE_KEY, AUTH_STORAGE_KEY, LANG_KEY } from './config.js';
import { detectLang, setLang } from './i18n.js';

const T = {
  fr: {
    pageTitle: 'F-Mind — Compte',
    signup: 'Créer un compte',
    login: 'Se connecter',
    confirm: 'Confirmer le compte',
    forgot: 'Mot de passe oublié',
    reset: 'Nouveau mot de passe',
    signedInTitle: 'Compte connecté',
    signedInDesc: 'Tu es connecté en tant que :',
    openApp: 'Ouvrir F-Mind',
    logout: 'Se déconnecter',
    email: 'E-mail',
    pass: 'Mot de passe (12 caractères min.)',
    newPass: 'Nouveau mot de passe (12 caractères min.)',
    code: 'Code reçu par e-mail',
    toLogin: 'J’ai déjà un compte',
    toSignup: 'Créer un compte',
    toForgot: 'Mot de passe oublié ?',
    resend: 'Renvoyer le code',
    resendWait: 'Renvoyer dans {s}s',
    sendReset: 'Envoyer le lien',
    updatePass: 'Mettre à jour',
    back: '← Retour',
    backLogin: '← Retour à la connexion',
    short: 'Le mot de passe doit contenir au moins 12 caractères.',
    noPass: 'Saisis ton mot de passe.',
    badEmail: 'Adresse e-mail invalide.',
    sent: 'Code envoyé. Vérifie ta boîte e-mail.',
    resetSent: 'Si un compte existe pour cet e-mail, un lien de réinitialisation a été envoyé.',
    passUpdated: 'Mot de passe mis à jour. Redirection…',
    badLogin: 'E-mail ou mot de passe incorrect.',
    notConfirmed: 'Compte non confirmé : saisis le code reçu.',
    generic: 'Une erreur est survenue. Réessaie.',
    badCode: 'Code invalide ou expiré.',
    noCode: 'Saisis le code reçu.',
    loggedOut: 'Tu es déconnecté.',
  },
  en: {
    pageTitle: 'F-Mind — Account',
    signup: 'Create an account',
    login: 'Log in',
    confirm: 'Confirm your account',
    forgot: 'Forgot password',
    reset: 'New password',
    signedInTitle: 'Signed in',
    signedInDesc: 'You are signed in as:',
    openApp: 'Open F-Mind',
    logout: 'Log out',
    email: 'Email',
    pass: 'Password (12 characters min.)',
    newPass: 'New password (12 characters min.)',
    code: 'Code received by email',
    toLogin: 'I already have an account',
    toSignup: 'Create an account',
    toForgot: 'Forgot password?',
    resend: 'Resend code',
    resendWait: 'Resend in {s}s',
    sendReset: 'Send reset link',
    updatePass: 'Update password',
    back: '← Back',
    backLogin: '← Back to log in',
    short: 'Password must be at least 12 characters.',
    noPass: 'Enter your password.',
    badEmail: 'Invalid email address.',
    sent: 'Code sent. Check your inbox.',
    resetSent: 'If an account exists for this email, a reset link has been sent.',
    passUpdated: 'Password updated. Redirecting…',
    badLogin: 'Incorrect email or password.',
    notConfirmed: 'Account not confirmed: enter the code you received.',
    generic: 'Something went wrong. Try again.',
    badCode: 'Invalid or expired code.',
    noCode: 'Enter the code you received.',
    loggedOut: 'You are logged out.',
  },
};

let lang = detectLang();
const t = (k, vars = {}) => {
  let s = T[lang][k] ?? T.fr[k] ?? k;
  Object.entries(vars).forEach(([key, val]) => { s = s.replaceAll(`{${key}}`, String(val)); });
  return s;
};
const $ = id => document.getElementById(id);

const sb = globalThis.supabase
  ? globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY },
    })
  : null;

const params = new URLSearchParams(location.search);
let mode = params.get('mode') === 'login' ? 'login' : params.get('mode') === 'forgot' ? 'forgot' : 'signup';
let pendingEmail = '';
let currentSession = null;
let resendTimer = null;
let resendLeft = 0;

function msg(text, ok = false) {
  const m = $('msg');
  m.textContent = text || '';
  m.className = ok ? 'ok' : '';
}

function startResendCooldown(seconds = 60) {
  if (resendTimer) clearInterval(resendTimer);
  resendLeft = seconds;
  const update = () => {
    const btn = $('resend');
    if (resendLeft > 0) {
      btn.disabled = true;
      btn.textContent = t('resendWait', { s: resendLeft });
    } else {
      btn.disabled = false;
      btn.textContent = t('resend');
      clearInterval(resendTimer);
      resendTimer = null;
    }
  };
  update();
  resendTimer = setInterval(() => {
    resendLeft--;
    update();
  }, 1000);
}

function stopResendCooldown() {
  if (resendTimer) {
    clearInterval(resendTimer);
    resendTimer = null;
  }
  resendLeft = 0;
  $('resend').disabled = false;
}

function render() {
  document.documentElement.lang = lang;
  document.title = t('pageTitle');
  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.langBtn === lang));
  });
  document.querySelectorAll('[data-t]').forEach(el => {
    el.textContent = t(el.dataset.t);
  });

  const signedInView = Boolean(currentSession && mode !== 'reset');
  $('signed-in-panel').hidden = !signedInView;
  $('auth-panel').hidden = signedInView;

  if (signedInView) {
    $('title').textContent = t('signedInTitle');
    $('user-email').textContent = currentSession.user?.email || '';
    return;
  }

  const confirming = mode === 'confirm';
  const forgot = mode === 'forgot';
  const reset = mode === 'reset';

  $('title').textContent = t(mode);
  $('submit').textContent = forgot ? t('sendReset') : reset ? t('updatePass') : t(mode);
  $('f-email').hidden = reset;
  $('f-pass').hidden = confirming || forgot;
  $('f-code').hidden = !confirming;
  $('email').readOnly = confirming;
  $('pass-label').textContent = reset ? t('newPass') : t('pass');
  $('pass').autocomplete = (mode === 'signup' || reset) ? 'new-password' : 'current-password';
  $('switch').textContent = (confirming || forgot || reset)
    ? t('backLogin')
    : mode === 'signup'
      ? t('toLogin')
      : t('toSignup');
  $('forgot-btn').hidden = mode !== 'login';
  $('forgot-btn').textContent = t('toForgot');
  $('resend').hidden = !confirming;
  if (confirming && !resendTimer) $('resend').textContent = t('resend');
}

function fail(err) {
  const m = (err && err.message || '').toLowerCase();
  if (m.includes('not confirmed')) return t('notConfirmed');
  if (m.includes('invalid login')) return t('badLogin');
  if (m.includes('token') || m.includes('expired')) return t('badCode');
  if (m.includes('at least') || m.includes('weak')) return t('short');
  return t('generic');
}

function done() {
  location.href = './app.html';
}

document.querySelectorAll('[data-lang-btn]').forEach(btn => {
  btn.addEventListener('click', () => {
    lang = btn.dataset.langBtn === 'en' ? 'en' : 'fr';
    setLang(lang);
    try { localStorage.setItem(LANG_KEY, lang); } catch {}
    render();
  });
});

$('switch').addEventListener('click', () => {
  if (mode === 'confirm' || mode === 'forgot' || mode === 'reset') {
    $('code').value = '';
    stopResendCooldown();
    mode = 'login';
  } else {
    mode = mode === 'signup' ? 'login' : 'signup';
  }
  msg('');
  render();
});

$('forgot-btn').addEventListener('click', () => {
  mode = 'forgot';
  msg('');
  render();
});

$('logout-btn').addEventListener('click', async () => {
  if (!sb) return;
  await sb.auth.signOut();
  currentSession = null;
  mode = 'login';
  msg(t('loggedOut'), true);
  render();
});

$('resend').addEventListener('click', async () => {
  if (!sb || resendLeft > 0 || !pendingEmail) return;
  startResendCooldown(60);
  const { error } = await sb.auth.resend({ type: 'signup', email: pendingEmail });
  msg(error ? fail(error) : t('sent'), !error);
});

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  msg('');
  if (!sb) {
    msg(t('generic'));
    return;
  }
  const email = $('email').value.trim();
  const pass = $('pass').value;
  const btn = $('submit');
  btn.disabled = true;

  try {
    if (mode === 'confirm') {
      const token = $('code').value.trim();
      if (!token) return msg(t('noCode'));
      const { error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type: 'signup' });
      if (error) return msg(fail(error));
      $('code').value = '';
      stopResendCooldown();
      return done();
    }

    if (mode === 'reset') {
      if (pass.length < 12) return msg(t('short'));
      const { error } = await sb.auth.updateUser({ password: pass });
      $('pass').value = '';
      if (error) return msg(fail(error));
      msg(t('passUpdated'), true);
      setTimeout(done, 1000);
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) return msg(t('badEmail'));

    if (mode === 'forgot') {
      const redirectTo = new URL('./auth.html', location.href).href;
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return msg(fail(error));
      return msg(t('resetSent'), true);
    }

    if (mode === 'signup') {
      if (pass.length < 12) return msg(t('short'));
      const { data, error } = await sb.auth.signUp({ email, password: pass });
      $('pass').value = '';
      if (error) return msg(fail(error));
      pendingEmail = email;
      if (data.session) return done();
      mode = 'confirm';
      startResendCooldown(60);
      render();
      return msg(t('sent'), true);
    }

    if (!pass) return msg(t('noPass'));
    const { error } = await sb.auth.signInWithPassword({ email, password: pass });
    $('pass').value = '';
    if (error) {
      if ((error.message || '').toLowerCase().includes('not confirmed')) {
        pendingEmail = email;
        await sb.auth.resend({ type: 'signup', email });
        mode = 'confirm';
        startResendCooldown(60);
        render();
        return msg(t('notConfirmed'));
      }
      return msg(fail(error));
    }
    done();
  } catch {
    msg(t('generic'));
  } finally {
    btn.disabled = false;
  }
});

if (sb) {
  sb.auth.onAuthStateChange((event, session) => {
    currentSession = session;
    if (event === 'PASSWORD_RECOVERY') {
      mode = 'reset';
      msg('');
    }
    render();
  });
  sb.auth.getSession().then(({ data }) => {
    currentSession = data?.session || null;
    render();
  }).catch(() => render());
} else {
  render();
}

if (window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}
