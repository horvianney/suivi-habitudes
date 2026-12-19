import { TAB_SHORTCUTS } from '../config.js';
import { esc, dk, addD, dur, actDay, todayKey, getCategoryColor } from '../utils.js';
import { t, getLocale } from '../i18n.js';

export function vInsights(ctx) {
  const { S, UI } = ctx;
  const locale = getLocale();
  const today = todayKey();
  const todayActs = S.acts.filter(a => actDay(a) === today);
  const categories = [...new Set(todayActs.map(a => a.cat))].map(name => ({
    name,
    color: getCategoryColor(name, S.categoryColors, S.categories),
    time: todayActs
      .filter(a => a.cat === name)
      .reduce((sum, a) => sum + Math.max(0, a.end - a.start), 0),
  }));
  const totalToday = categories.reduce((sum, item) => sum + item.time, 0);

  let offset = 0;
  // Guard against division by zero when logged activities have 0 ms duration
  const donutStops = totalToday > 0
    ? categories
        .map(item => {
          const start = offset;
          offset += (item.time / totalToday) * 100;
          return `${item.color} ${start}% ${offset}%`;
        })
        .join(',')
    : 'var(--line) 0% 100%';

  const days = [];
  for (let i = 6; i >= 0; i--) days.push(addD(new Date(), -i));
  const dayTotals = days.map(day =>
    S.acts
      .filter(a => actDay(a) === dk(day))
      .reduce((sum, a) => sum + Math.max(0, a.end - a.start), 0)
  );
  const weekTotal = dayTotals.reduce((sum, value) => sum + value, 0);
  const weekMax = Math.max(...dayTotals, 1);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 7 + i).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').slice(0, 2)
  );

  const activeHabits = S.habits.filter(h => !h.archived);
  const completed = activeHabits.filter(h => h.days[today]).length;
  const habitPct = activeHabits.length ? Math.round((completed / activeHabits.length) * 100) : 0;

  let h = `<div class="insights-heading"><div><div class="page-kicker">${esc(t('insights.kicker'))}</div><h2>${esc(t('insights.title'))}</h2></div><span class="insights-live" aria-hidden="true"></span></div>`;

  const countLabel = todayActs.length === 1
    ? t('insights.actOne', { n: 1 })
    : t('insights.actMany', { n: todayActs.length });

  h += `<section class="insight-card"><div class="insight-card-heading"><h3>${esc(t('insights.todayActivity'))}</h3><span>${esc(countLabel)}</span></div>`;
  h += `<div class="donut-wrap"><div class="donut-chart" style="background:conic-gradient(${donutStops})" role="img" aria-label="${esc(t('insights.todayAria', { dur: dur(totalToday) }))}"><div class="donut-center"><strong>${dur(totalToday)}</strong><span>${esc(t('insights.todayLabel'))}</span></div></div></div>`;
  h += categories.length
    ? `<ul class="insight-legend">${categories
        .map(
          item =>
            `<li><span class="legend-label"><i style="background:${item.color}"></i>${esc(item.name)}</span><strong>${dur(item.time)}</strong></li>`
        )
        .join('')}</ul>`
    : `<p class="insight-empty">${esc(t('insights.emptyToday'))}</p>`;
  h += `</section>`;

  h += `<section class="insight-card"><div class="insight-card-heading"><h3>${esc(t('insights.thisWeek'))}</h3><span>${esc(t('insights.last7'))}</span></div>`;
  h += `<div class="week-total">${dur(weekTotal)}</div>`;
  h += `<div class="week-chart" role="img" aria-label="${esc(t('insights.weekChartAria'))}">${dayTotals
    .map((value, index) => {
      const height = value ? Math.max((value / weekMax) * 100, 5) : 0;
      const lbl = weekdays[days[index].getDay()];
      return `<div class="week-column" title="${esc(lbl)} : ${esc(dur(value))}"><div class="week-track"><i style="height:${height}%"></i></div><span>${esc(lbl)}</span></div>`;
    })
    .join('')}</div></section>`;

  const analyticsTab = UI.tab === 'stats' ? 'today' : 'stats';
  const analyticsLabel = UI.tab === 'stats' ? t('common.backDashboard') : t('nav.stats');
  h += `<section class="insight-card"><div class="insight-card-heading"><h3>${esc(t('insights.habitsToday'))}</h3><span>${completed}/${activeHabits.length}</span></div>`;
  h += `<div class="habit-summary"><strong>${habitPct}%</strong><div class="bar" role="progressbar" aria-valuenow="${habitPct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${habitPct}%;background:var(--ok)"></i></div></div>`;
  h += `<p class="habit-summary-note">${esc(activeHabits.length ? t('insights.habitsDone') : t('insights.habitsEmpty'))}</p></section>`;
  h += `<button type="button" class="insight-link" data-a="tab" data-id="${analyticsTab}" aria-keyshortcuts="${TAB_SHORTCUTS[analyticsTab]}" title="${esc(analyticsLabel)} (${TAB_SHORTCUTS[analyticsTab]})">${esc(analyticsLabel)} <span aria-hidden="true">→</span></button>`;
  return h;
}
