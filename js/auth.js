import { LANG_KEY, THEME_KEY } from './config.js';
import { detectLang, setLang } from './i18n.js';
import {
  getSession,
  onAuthStateChange,
  signUpWithEmail,
  signInWithEmail,
  sendVerificationOtp,
  verifyEmailOtp,
  requestPasswordReset,
  resetPassword,
  signOut,
} from './neon-sync.js';

const T = {
  fr: {
    pageTitle: 'F-Mind — Compte',
    tabLogin: 'Connexion',
    tabSignup: 'Inscription',
    signup: 'Créer un compte',
    login: 'Se connecter',
    confirm: 'Confirmer ton e-mail',
    forgot: 'Mot de passe oublié',
    reset: 'Nouveau mot de passe',
    signedInTitle: 'Compte connecté',
    signedInSub: 'Ta synchronisation cloud est active sur cet appareil.',
    subSignup: 'Synchronise tes habitudes, activités et notes entre tes appareils.',
    subLogin: 'Connecte-toi pour retrouver tes données synchronisées.',
    subConfirm: 'Saisis le code de vérification envoyé à ton adresse e-mail.',
    subForgot: 'Saisis ton e-mail pour recevoir un lien de réinitialisation.',
    subReset: 'Choisis un nouveau mot de passe pour sécuriser ton compte.',
    signedInDesc: 'Connecté en tant que',
    openApp: 'Ouvrir F-Mind',
    logout: 'Se déconnecter',
    email: 'Adresse e-mail',
    emailPlaceholder: 'nom@exemple.com',
    pass: 'Mot de passe',
    newPass: 'Nouveau mot de passe',
    passHint: '12 caractères minimum.',
    showPass: 'Afficher le mot de passe',
    hidePass: 'Masquer le mot de passe',
    code: 'Code de vérification',
    toForgot: 'Mot de passe oublié ?',
    resend: 'Renvoyer le code',
    resendWait: 'Renvoyer dans {s}s',
    sendReset: 'Envoyer le lien',
    updatePass: 'Mettre à jour le mot de passe',
    or: 'ou',
    continueLocal: 'Continuer en mode local sans compte',
    back: '← Retour à l’accueil',
    terms: 'CGU',
    privacy: 'Confidentialité',
    backLogin: '← Retour à la connexion',
    short: 'Le mot de passe doit contenir au moins 12 caractères.',
    noPass: 'Saisis ton mot de passe.',
    badEmail: 'Adresse e-mail invalide.',
    sent: 'Code envoyé. Vérifie ta boîte e-mail.',
    resetSent: 'Si un compte existe pour cet e-mail, un lien de réinitialisation a été envoyé.',
    passUpdated: 'Mot de passe mis à jour. Redirection…',
    badLogin: 'E-mail ou mot de passe incorrect.',
    notConfirmed: 'Compte non confirmé : saisis le code reçu.',
    alreadyExists: 'Un compte existe déjà pour cet e-mail.',
    generic: 'Une erreur est survenue. Réessaie.',
    badCode: 'Code invalide ou expiré.',
    noCode: 'Saisis le code reçu.',
    loggedOut: 'Tu es déconnecté.',
  },
  en: {
    pageTitle: 'F-Mind — Account',
    tabLogin: 'Log in',
    tabSignup: 'Sign up',
    signup: 'Create an account',
    login: 'Log in',
    confirm: 'Verify your email',
    forgot: 'Forgot password',
    reset: 'New password',
    signedInTitle: 'Signed in',
    signedInSub: 'Cloud sync is active on this device.',
    subSignup: 'Sync your habits, activities, and notes across your devices.',
    subLogin: 'Log in to access your synced data.',
    subConfirm: 'Enter the verification code sent to your email address.',
    subForgot: 'Enter your email to receive a password reset link.',
    subReset: 'Choose a new password to secure your account.',
    signedInDesc: 'Signed in as',
    openApp: 'Open F-Mind',
    logout: 'Log out',
    email: 'Email address',
    emailPlaceholder: 'you@example.com',
    pass: 'Password',
    newPass: 'New password',
    passHint: 'At least 12 characters.',
    showPass: 'Show password',
    hidePass: 'Hide password',
    code: 'Verification code',
    toForgot: 'Forgot password?',
    resend: 'Resend code',
    resendWait: 'Resend in {s}s',
    sendReset: 'Send reset link',
    updatePass: 'Update password',
    or: 'or',
    continueLocal: 'Continue locally without an account',
    back: '← Back to home',
    terms: 'Terms',
    privacy: 'Privacy',
    backLogin: '← Back to log in',
    short: 'Password must be at least 12 characters.',
    noPass: 'Enter your password.',
    badEmail: 'Invalid email address.',
    sent: 'Code sent. Check your inbox.',
    resetSent: 'If an account exists for this email, a reset link has been sent.',
    passUpdated: 'Password updated. Redirecting…',
    badLogin: 'Incorrect email or password.',
    notConfirmed: 'Account not confirmed: enter the code you received.',
    alreadyExists: 'An account already exists for this email.',
    generic: 'Something went wrong. Try again.',
    badCode: 'Invalid or expired code.',
    noCode: 'Enter the code you received.',
    loggedOut: 'You are logged out.',
  },
};

function applyThemePreference() {
  let saved = 'system';
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark') saved = raw;
  } catch {}
  if (saved === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = saved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved === 'dark' || (saved === 'system' && prefersDark);
    meta.content = isDark ? '#0a0a0f' : '#f4f2ff';
  }
}

let lang = detectLang();
const t = (k, vars = {}) => {
  let s = T[lang][k] ?? T.fr[k] ?? k;
  Object.entries(vars).forEach(([key, val]) => { s = s.replaceAll(`{${key}}`, String(val)); });
  return s;
};
const $ = id => document.getElementById(id);

const params = new URLSearchParams(location.search);
const resetToken = params.get('token') || '';
let mode = resetToken
  ? 'reset'
  : params.get('mode') === 'login'
    ? 'login'
    : params.get('mode') === 'forgot'
      ? 'forgot'
      : 'signup';
let pendingEmail = '';
let currentSession = null;
let resendTimer = null;
let resendLeft = 0;

function msg(text, ok = false) {
  const m = $('msg');
  m.textContent = text || '';
  m.className = ok ? 'msg ok' : 'msg';
}

function setPasswordVisible(visible) {
  const input = $('pass');
  const btn = $('toggle-pass');
  const eyeOpen = $('eye-open');
  const eyeClosed = $('eye-closed');
  if (!input || !btn) return;
  input.type = visible ? 'text' : 'password';
  btn.setAttribute('aria-pressed', String(visible));
  btn.setAttribute('aria-label', visible ? t('hidePass') : t('showPass'));
  if (eyeOpen) eyeOpen.hidden = visible;
  if (eyeClosed) eyeClosed.hidden = !visible;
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
  $('email').placeholder = t('emailPlaceholder');

  const signedInView = Boolean(currentSession && mode !== 'reset');
  $('signed-in-panel').hidden = !signedInView;
  $('auth-panel').hidden = signedInView;

  const showModeTabs = !signedInView && (mode === 'login' || mode === 'signup');
  $('mode-tabs').hidden = !showModeTabs;
  document.querySelectorAll('#mode-tabs [data-mode]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
  });

  if (signedInView) {
    $('title').textContent = t('signedInTitle');
    $('subtitle').textContent = t('signedInSub');
    $('user-email').textContent = currentSession.user?.email || '';
    return;
  }

  const confirming = mode === 'confirm';
  const forgot = mode === 'forgot';
  const reset = mode === 'reset';

  const subtitleMap = {
    signup: 'subSignup',
    login: 'subLogin',
    confirm: 'subConfirm',
    forgot: 'subForgot',
    reset: 'subReset',
  };
  $('title').textContent = t(mode);
  $('subtitle').textContent = t(subtitleMap[mode] || 'subLogin');
  $('submit').textContent = forgot ? t('sendReset') : reset ? t('updatePass') : t(mode);
  $('f-email').hidden = reset;
  $('f-pass').hidden = confirming || forgot;
  $('f-code').hidden = !confirming;
  $('email').readOnly = confirming;

  const showPassHint = mode === 'signup' || reset;
  $('pass-label').textContent = reset ? t('newPass') : t('pass');
  $('pass-hint').textContent = t('passHint');
  $('pass-hint').hidden = !showPassHint;
  if (showPassHint) $('pass').setAttribute('aria-describedby', 'pass-hint');
  else $('pass').removeAttribute('aria-describedby');
  $('pass').autocomplete = (mode === 'signup' || reset) ? 'new-password' : 'current-password';
  setPasswordVisible($('pass').type === 'text');

  $('forgot-btn').hidden = mode !== 'login';
  $('forgot-btn').textContent = t('toForgot');
  $('resend').hidden = !confirming;
  if (confirming && !resendTimer) $('resend').textContent = t('resend');

  const showBackToLogin = confirming || forgot || reset;
  $('switch').hidden = !showBackToLogin;
  $('switch').textContent = t('backLogin');
  $('secondary-actions').hidden = !confirming && !showBackToLogin;
}

function fail(err) {
  const m = String(err?.message || '').toLowerCase();
  const c = String(err?.code || '').toLowerCase();
  if (m.includes('not verified') || m.includes('not confirmed') || c.includes('email_not_verified')) {
    return t('notConfirmed');
  }
  if (
    m.includes('already exists') ||
    m.includes('already registered') ||
    m.includes('duplicate') ||
    c.includes('user_already_exists')
  ) {
    return t('alreadyExists');
  }
  if (
    m.includes('invalid email or password') ||
    m.includes('invalid credentials') ||
    m.includes('invalid login') ||
    c.includes('invalid_email_or_password')
  ) {
    return t('badLogin');
  }
  if (m.includes('otp') || m.includes('token') || m.includes('expired') || c.includes('invalid_otp') || c.includes('invalid_token')) {
    return t('badCode');
  }
  if (m.includes('at least') || m.includes('too short') || m.includes('weak') || c.includes('password_too_short')) {
    return t('short');
  }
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

document.querySelectorAll('#mode-tabs [data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.mode === 'login' ? 'login' : 'signup';
    if (next === mode) return;
    mode = next;
    setPasswordVisible(false);
    msg('');
    render();
  });
});

$('toggle-pass').addEventListener('click', () => {
  setPasswordVisible($('pass').type === 'password');
  $('pass').focus();
});

$('switch').addEventListener('click', () => {
  $('code').value = '';
  stopResendCooldown();
  setPasswordVisible(false);
  mode = 'login';
  msg('');
  render();
});

$('forgot-btn').addEventListener('click', () => {
  mode = 'forgot';
  setPasswordVisible(false);
  msg('');
  render();
});

$('logout-btn').addEventListener('click', async () => {
  await signOut();
  currentSession = null;
  mode = 'login';
  msg(t('loggedOut'), true);
  render();
});

$('resend').addEventListener('click', async () => {
  if (resendLeft > 0 || !pendingEmail) return;
  startResendCooldown(60);
  const { error } = await sendVerificationOtp(pendingEmail);
  msg(error ? fail(error) : t('sent'), !error);
});

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  msg('');
  const email = $('email').value.trim();
  const pass = $('pass').value;
  setPasswordVisible(false);
  const btn = $('submit');
  btn.disabled = true;

  try {
    if (mode === 'confirm') {
      const otp = $('code').value.trim();
      if (!otp) return msg(t('noCode'));
      const { error } = await verifyEmailOtp({ email: pendingEmail, otp });
      if (error) return msg(fail(error));
      $('code').value = '';
      stopResendCooldown();
      return done();
    }

    if (mode === 'reset') {
      if (pass.length < 12) return msg(t('short'));
      const { error } = await resetPassword({ newPassword: pass, token: resetToken });
      $('pass').value = '';
      if (error) return msg(fail(error));
      msg(t('passUpdated'), true);
      setTimeout(done, 1000);
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) return msg(t('badEmail'));

    if (mode === 'forgot') {
      const redirectTo = new URL('./auth.html', location.href).href;
      const { error } = await requestPasswordReset({ email, redirectTo });
      if (error) return msg(fail(error));
      return msg(t('resetSent'), true);
    }

    if (mode === 'signup') {
      if (pass.length < 12) return msg(t('short'));
      const { data, error } = await signUpWithEmail({ email, password: pass });
      $('pass').value = '';
      if (error) return msg(fail(error));
      pendingEmail = email;
      if (data?.session) return done();
      mode = 'confirm';
      startResendCooldown(60);
      render();
      return msg(t('sent'), true);
    }

    if (!pass) return msg(t('noPass'));
    const { error } = await signInWithEmail({ email, password: pass });
    $('pass').value = '';
    if (error) {
      const errMsg = String(error.message || '').toLowerCase();
      const errCode = String(error.code || '').toLowerCase();
      if (errMsg.includes('not verified') || errMsg.includes('not confirmed') || errCode.includes('email_not_verified')) {
        pendingEmail = email;
        await sendVerificationOtp(email);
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

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyThemePreference);
}
applyThemePreference();
render();

onAuthStateChange(session => {
  currentSession = session;
  render();
});

getSession()
  .then(session => {
    currentSession = session;
    render();
  })
  .catch(() => render());

if (window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}
