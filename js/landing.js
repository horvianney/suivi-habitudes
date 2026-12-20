(() => {
  const T = {
    fr: {},
    en: {
      'meta.title': 'F-Mind — Habits, focus, and daily clarity',
      'meta.desc': 'F-Mind brings habits, Pomodoro focus, daily notes, and analytics together in one calm, offline-ready workspace. Free and no commitment.',
      'nav.story': 'Method',
      'nav.features': 'Features',
      'nav.pricing': 'Pricing',
      'nav.faq': 'FAQ',
      'nav.login': 'Log in',
      'nav.open': 'Open app',
      'nav.menu': 'Menu',
      'hero.badge': 'CALME Method · Free and offline-ready',
      'hero.title': 'Organize your habits and move forward with clarity, every day.',
      'hero.sub': 'Habits, Pomodoro timer, daily notes, and clear analytics in a single simple workspace that respects your privacy.',
      'hero.cta': 'Start for free',
      'hero.signup': 'Create an account',
      'hero.c1': 'Free',
      'hero.c2': 'No account required',
      'hero.c3': 'PC, tablet & mobile',
      'hero.note': 'Screenshots with demo data. The layout adapts automatically to your screen and is available in French and English.',
      'alt.pc': 'F-Mind on a computer',
      'alt.tab': 'F-Mind on a tablet',
      'alt.mob': 'F-Mind on a phone',
      'alt.today': 'Today view',
      'alt.habits': 'Habits view',
      'alt.pomo': 'Pomodoro view',
      'alt.stats': 'Statistics view',
      's.kick': 'About',
      's.title': 'Why I built F-Mind',
      's.whoName': 'Vianney HOR',
      's.whoRole': 'Creator of F-Mind',
      's.p1': 'I was stuck in a loop of disorder. Lots of effort, few results, and always the feeling of chasing time.',
      's.p2': 'I wanted to work less, but better: more free time, more consistency, and more daily clarity.',
      's.p3': 'The CALME method helped me structure my days both personally and professionally. F-Mind is the simple tool I built to apply it every day.',
      's.stat': 'of my 2026 goals achieved',
      'f.kick': 'Features',
      'f.title': 'Everything you need to stay consistent',
      'f.sub': 'No unnecessary distractions: each screen serves a clear purpose in your day.',
      'r1.t': 'One clear view for your day',
      'r1.p': 'Your daily habits, timer, and daily notes live in one place. Check in, track your time, move forward.',
      'r1.l1': 'Daily habits and streak tracking',
      'r1.l2': 'Timer (pause/resume) or manual time entry',
      'r2.t': 'Habits that last',
      'r2.p': 'Set a weekly goal for each habit and track your consistency over 14 or 30 days.',
      'r2.l1': 'Weekly goal, rename, reorder, and archive',
      'r2.l2': 'Current and best streak tracking',
      'r3.t': 'Pomodoro focus',
      'r3.p': 'Work in structured focus sessions with regular breaks, at the heart of the CALME method.',
      'r3.l1': 'Configurable durations, sound chime, and notifications',
      'r3.l2': 'Automatic logging into your statistics',
      'r4.t': 'Readable insights',
      'r4.p': 'Time by category, habit consistency, and weekly goals to adjust your pace calmly.',
      'r4.l1': '7, 30, and 90-day analytics with CSV export',
      'r4.l2': 'Goals and custom colors per category',
      'i.kick': 'Built for daily use',
      'i.title': 'Simple, reliable, and transparent',
      'i1.t': 'Cross-device',
      'i1.p': 'Install F-Mind directly from your browser as an offline-ready app on computer, tablet, or phone.',
      'i1.b': 'Optional cloud sync',
      'i2.t': 'Privacy by default',
      'i2.p': 'Your data stays local without an account. Zero ads, zero trackers, JSON/CSV export, and full deletion anytime.',
      'i2.b': 'Local-first',
      'i3.t': 'Finance tracking',
      'i3.p': 'Accounts, categories, expenses, and transfers alongside your habits — currently in preparation for Android.',
      'i3.b': 'Android roadmap',
      'h.kick': 'How it works',
      'h.title': 'Four simple steps',
      'h1.t': 'Choose',
      'h1.p': 'Define your habits, categories, and weekly goals.',
      'h2.t': 'Act',
      'h2.p': 'Check off tasks, start a Pomodoro, and log your time.',
      'h3.t': 'Measure',
      'h3.p': 'Track your streaks, history, and weekly progress.',
      'h4.t': 'Adjust',
      'h4.p': 'Keep a sustainable pace, week after week.',
      'p.kick': 'Pricing',
      'p.title': 'Free to get started',
      'p.sub': 'Some advanced features may become paid in the future. You will be notified before any change.',
      'p.now': 'Today',
      'p.l1': 'Habits, Pomodoro, daily notes, and analytics',
      'p.l2': 'Optional account and cloud sync',
      'p.l3': 'No commitment or credit card',
      'q.title': 'Frequently asked questions',
      'q1.q': 'Is F-Mind really free?',
      'q1.a': 'Yes, for now. Paid features may be introduced later, with no commitment or automatic billing.',
      'q2.q': 'Is my data private?',
      'q2.a': 'You can use F-Mind completely offline in local mode, with zero ads and zero trackers. Our privacy policy explains how optional accounts work.',
      'q3.q': 'Which devices can I use?',
      'q3.a': 'Computer, tablet, and phone via the web (installable offline PWA). A dedicated Android version with finance tracking is planned.',
      'q4.q': 'What is the CALME method?',
      'q4.a': 'A calm, practical approach to escape disorder: working in focused sessions with regular breaks and tracking progress without unnecessary pressure.',
      'q.contactLead': 'Have a question or feedback?',
      'end.title': 'Ready for more calm and consistency?',
      'end.sub': 'Open the app right away in local mode, or create an account to sync across your devices.',
      'ft.terms': 'Terms of use',
      'ft.privacy': 'Privacy policy',
    },
  };

  function applyThemePreference() {
    let saved = 'system';
    try {
      const raw = localStorage.getItem('fmind.theme');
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

  const nodes = document.querySelectorAll('[data-i18n]');
  const alts = document.querySelectorAll('[data-i18n-alt]');
  nodes.forEach(n => { T.fr[n.dataset.i18n] = n.textContent; });
  alts.forEach(n => { T.fr[n.dataset.i18nAlt] = n.alt; });

  const descEl = document.querySelector('meta[name="description"]');
  T.fr['meta.title'] = document.title;
  T.fr['meta.desc'] = descEl.content;

  const KEY = 'fmind.lang';
  function detect() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'fr' || saved === 'en') return saved;
    } catch {}
    const langs = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'fr'];
    return String(langs[0]).toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  function apply(lang) {
    const d = T[lang] || T.fr;
    document.documentElement.lang = lang;
    nodes.forEach(n => {
      const v = d[n.dataset.i18n];
      if (v !== undefined) n.textContent = v;
    });
    alts.forEach(n => {
      const v = d[n.dataset.i18nAlt];
      if (v !== undefined) n.alt = v;
    });
    document.title = d['meta.title'];
    descEl.content = d['meta.desc'];
    document.querySelectorAll('[data-lang]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
  }

  document.querySelectorAll('[data-lang]').forEach(b => {
    b.addEventListener('click', () => {
      try { localStorage.setItem(KEY, b.dataset.lang); } catch {}
      apply(b.dataset.lang);
    });
  });

  const menuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('mainNavLinks');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Fallback for mutually exclusive <details name="faq"> in older browsers
  if (typeof HTMLDetailsElement !== 'undefined' && !Object.hasOwn(HTMLDetailsElement.prototype, 'name')) {
    document.addEventListener('toggle', event => {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement) || !details.open || !details.hasAttribute('name')) return;
      const name = CSS.escape(details.getAttribute('name'));
      for (const other of document.querySelectorAll(`details[name="${name}"]`)) {
        if (other !== details) other.open = false;
      }
    }, { capture: true });
  }

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyThemePreference);
  }
  applyThemePreference();
  apply(detect());

  if (window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
})();
