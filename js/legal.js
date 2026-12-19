(() => {
  const LANG_KEY = 'fmind.lang';
  function detectLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'fr' || saved === 'en') return saved;
    } catch {}
    const langs = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'fr'];
    return String(langs[0]).toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang-block]').forEach(el => {
      el.hidden = el.dataset.langBlock !== lang;
    });
    document.querySelectorAll('[data-lang-btn]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.langBtn === lang));
    });
    const titleEl = document.querySelector(`title[data-title-${lang}]`);
    if (titleEl) {
      document.title = titleEl.getAttribute(`data-title-${lang}`);
    } else if (document.body.dataset[`title${lang.toUpperCase()}`]) {
      document.title = document.body.dataset[`title${lang.toUpperCase()}`];
    }
  }

  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.langBtn;
      if (next !== 'fr' && next !== 'en') return;
      try { localStorage.setItem(LANG_KEY, next); } catch {}
      applyLang(next);
    });
  });

  applyLang(detectLang());
})();
