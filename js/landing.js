(() => {
  const T = {
    fr: {},
    en: {
      'meta.title': 'F-Mind — Level up your real life',
      'meta.desc': 'F-Mind brings habits, focus and daily notes into one progression system, born from the CALME method. Free, no commitment.',
      'nav.story': 'My story',
      'nav.features': 'The app',
      'nav.pricing': 'Pricing',
      'nav.faq': 'FAQ',
      'nav.login': 'Log in',
      'nav.menu': 'Menu',
      'hero.tag': 'LEVEL 1 · CALME METHOD',
      'hero.title': 'The system that levels you up, day after day.',
      'hero.tagline': 'Level up your real life.',
      'hero.sub': 'Habits, focus and progress tracking in a single system.',
      'hero.cta': '▶ Start for free',
      'hero.more': 'My story',
      'hero.c1': 'Free',
      'hero.c2': 'No commitment',
      'hero.c3': 'PC, tablet, mobile',
      'hero.note': 'App screenshots with demo data. The layout adapts to your device. Available in French and English.',
      'alt.pc': 'F-Mind on a computer',
      'alt.tab': 'F-Mind on a tablet',
      'alt.mob': 'F-Mind on a phone',
      'dev.pc': 'PC',
      'dev.tab': 'TABLET',
      'dev.mob': 'MOBILE',
      's.kick': '▶ THE STORY',
      's.title': 'Why I built F-Mind',
      's.whoName': 'VIANNEY',
      's.whoRole': 'CREATOR',
      's.p1': 'I was stuck in a loop of disorder. Lots of effort, few results, and always the feeling of chasing time.',
      's.p2': 'I wanted to work less but earn more: more time, more productivity, more clarity.',
      's.p3': 'The CALME method got me out of that loop. It helped me move forward in my personal and professional life. F-Mind is the tool I built to apply it every day.',
      's.stat': 'of my 2026 goals achieved',
      'f.kick': '▶ THE APP',
      'f.title': 'What you get',
      'r1.t': 'One screen, your day',
      'r1.p': 'Your daily habits, your streak and your activity time in one place. Check in, start the timer, it is logged.',
      'r1.l1': 'Daily habits and streaks',
      'r1.l2': 'Timer (pause/resume) or manual time entry',
      'r2.t': 'Habits that stick',
      'r2.p': 'Set a weekly goal for each habit and watch your chain of days fill up.',
      'r2.l1': 'Weekly goal, rename, archive and 14/30d grid',
      'r2.l2': 'Current and best streak tracking',
      'r3.t': 'Pomodoro focus',
      'r3.p': 'Move forward in focus sessions with regular breaks, as the CALME method intends.',
      'r3.l1': 'Adjustable durations, chime and notifications',
      'r3.l2': 'Auto-log focus sessions into statistics',
      'r4.t': 'See where your energy goes',
      'r4.p': 'Time per category, habit consistency, goals: the numbers tell you what to adjust.',
      'r4.l1': '7, 30 and 90-day analytics & CSV export',
      'r4.l2': 'Goals and custom colors per category',
      'i.kick': '▶ INVENTORY',
      'i.title': 'Also in your bag',
      'i1.t': 'Finances',
      'i1.p': 'Accounts, categories, expenses and transfers alongside your habits — currently in preparation for Android.',
      'i1.b': 'ROADMAP ANDROID',
      'i2.t': 'PC, tablet and mobile',
      'i2.p': 'Install F-Mind as an offline-ready app directly from your browser on computer, tablet or phone.',
      'i2.b': 'SYNC: OPTIONAL',
      'i3.t': 'Your data',
      'i3.p': 'Local mode is the default, with JSON/CSV export and a clear privacy policy explaining everything stored.',
      'i3.b': 'TRANSPARENT',
      'h.kick': '▶ THE PRINCIPLE',
      'h.title': 'Every day is a quest',
      'h1.t': 'Choose',
      'h1.p': 'Your habits, your sessions, your goals.',
      'h2.t': 'Complete',
      'h2.p': 'Check in, focus, log the time you spent.',
      'h3.t': 'Observe',
      'h3.p': 'Streaks, statistics and goals show you the way.',
      'h4.t': 'Level up',
      'h4.p': 'Consistency does the rest, day after day.',
      'p.kick': '▶ PRICING',
      'p.title': 'Free to start',
      'p.sub': 'Some advanced features will become paid in the future. You will be notified before any change.',
      'p.now': 'Today',
      'p.l1': 'Habits, Pomodoro, daily notes and analytics',
      'p.l2': 'Optional account & cloud sync',
      'p.l3': 'No commitment',
      'q.title': 'Frequently asked questions',
      'q1.q': 'Is F-Mind really free?',
      'q1.a': 'Yes, for now. Paid features may come later, with no commitment on your side.',
      'q2.q': 'Is my data private?',
      'q2.a': 'You can use F-Mind completely offline in local mode, with zero ads and zero external font tracking. Our privacy policy details how data is handled.',
      'q3.q': 'Which devices?',
      'q3.a': 'On computer, tablet and phone through the web (installable PWA with offline support). A dedicated Android version with Finances is on the roadmap.',
      'q4.q': 'What is the CALME method?',
      'q4.a': 'It is the method that helped me out of disorder: moving forward in focus sessions with regular breaks, and tracking progress. F-Mind is built around it.',
      'end.title': 'Ready to level up?',
      'ft.terms': 'Terms of use',
      'ft.privacy': 'Privacy policy',
    },
  };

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

  apply(detect());

  if (window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
})();
