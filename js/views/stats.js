import { esc, dk, addD, startOfDay, dur, actDay, sumRange, getTrendBuckets, getCategoryColor } from '../utils.js';
import { t, getLocale } from '../i18n.js';
import { vCategoryDropdown, vActivityEditForm } from './components.js';

export function vActivityHistory(ctx) {
  const { S, UI } = ctx;
  const locale = getLocale();
  const q = UI.historySearch.trim().toLowerCase();
  const catFilter = UI.historyCategory;
  const allSorted = S.acts.slice().sort((a, b) => b.start - a.start);
  const filtered = allSorted.filter(a => {
    if (catFilter && a.cat !== catFilter) return false;
    if (q && !a.label.toLowerCase().includes(q) && !a.cat.toLowerCase().includes(q)) return false;
    return true;
  });
  const visible = filtered.slice(0, UI.historyLimit);
  const allCats = [...new Set([...S.categories, ...S.acts.map(a => a.cat)])];

  let h = `<section class="card"><h2>${esc(t('history.title'))} <span class="mut">${esc(t('history.count', { shown: visible.length, total: filtered.length }))}</span></h2>`;
  h += `<div class="f history-filters">`;
  h += `<input type="text" id="historySearch" value="${esc(UI.historySearch)}" placeholder="${esc(t('history.searchPlaceholder'))}" aria-label="${esc(t('common.search'))}">`;
  h += `<select id="historyCatFilter" data-a="historycat" aria-label="${esc(t('common.category'))}"><option value="">${esc(t('history.allCats'))}</option>${allCats
    .map(c => `<option value="${esc(c)}"${catFilter === c ? ' selected' : ''}>${esc(c)}</option>`)
    .join('')}</select>`;
  h += `<button type="button" class="g btn-sm" data-a="expcsv">${esc(t('history.exportCsv'))}</button>`;
  h += `</div>`;

  if (!allSorted.length) {
    return `${h}<p class="mut">${esc(t('history.empty'))}</p></section>`;
  }
  if (!filtered.length) {
    return `${h}<p class="mut">${esc(t('history.noMatch'))}</p></section>`;
  }

  h += visible
    .map(a => {
      const id = esc(a.id);
      const editing = UI.editingActivityId === a.id;
      const color = getCategoryColor(a.cat, S.categoryColors, S.categories);
      let item = `<div class="row history-item"><span><i class="cat-dot" style="background:${color}" aria-hidden="true"></i>${esc(a.label)} <small class="mut">${esc(a.cat)} · ${new Date(a.start).toLocaleString(locale)}</small></span><small class="mut">${dur(a.end - a.start)}</small>`;
      item += `<button type="button" class="g btn-sm" data-a="editact" data-id="${id}">${esc(editing ? t('common.close') : t('common.edit'))}</button>`;
      item += `<button type="button" class="x" data-a="dela" data-id="${id}" aria-label="${esc(t('common.delete'))} ${esc(a.label)}">✕</button></div>`;
      if (editing) item += vActivityEditForm(ctx, a);
      return item;
    })
    .join('');

  if (filtered.length > UI.historyLimit) {
    h += `<div class="f"><button type="button" class="g" data-a="moreacts">${esc(t('history.showMore'))}</button></div>`;
  }
  return `${h}</section>`;
}

export function vStats(ctx) {
  const { S, UI } = ctx;
  const locale = getLocale();
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) days.push(addD(now, -i));
  const per = days.map(d =>
    S.acts.filter(a => actDay(a) === dk(d)).reduce((s, a) => s + Math.max(0, a.end - a.start), 0)
  );
  const mx = Math.max(...per, 1);
  const wk = new Set(days.map(dk));
  const cat = Object.create(null);
  S.acts
    .filter(a => wk.has(actDay(a)))
    .forEach(a => {
      cat[a.cat] = (cat[a.cat] || 0) + Math.max(0, a.end - a.start);
    });
  const cm = Math.max(...Object.values(cat), 1);
  const tot = per.reduce((a, b) => a + b, 0);
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 7 + i).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').slice(0, 2)
  );

  let h = `<section class="card"><h2>${esc(t('stats.introTitle'))}</h2><p class="mut">${esc(t('stats.introDesc'))}</p><div class="f"><button type="button" class="g" data-a="tab" data-id="today">${esc(t('common.backDashboard'))}</button></div></section>`;

  h += `<section class="card"><h2>${esc(t('stats.perDayTitle'))} <span class="mut">${esc(t('stats.last7Days', { dur: dur(tot) }))}</span></h2>`;
  h += `<div class="cols">${per
    .map((p, i) => {
      const lbl = dayNames[days[i].getDay()];
      const shortVal = p > 0 ? dur(p) : '';
      return `<div title="${esc(lbl)} : ${esc(dur(p))}"><span class="col-val">${esc(shortVal)}</span><i style="height:${p > 0 ? Math.max(Math.round((p / mx) * 100), 4) : 0}%"></i><span>${esc(lbl)}</span></div>`;
    })
    .join('')}</div></section>`;

  // Full-day range start (00:00:00) so the oldest day is never truncated
  const rangeStart = startOfDay(addD(now, -(UI.statRange - 1)));
  const rangeEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const periodActs = S.acts.filter(a => a.start >= rangeStart.getTime() && a.start <= rangeEnd.getTime());
  const periodTotal = periodActs.reduce((sum, a) => sum + Math.max(0, a.end - a.start), 0);

  const currentWeek = sumRange(S.acts, addD(now, -6), now);
  const previousWeek = sumRange(S.acts, addD(now, -13), addD(now, -7));
  const variation = previousWeek ? Math.round(((currentWeek - previousWeek) / previousWeek) * 100) : null;

  // Fixed trend buckets: always include today and yesterday, matching exact periodTotal
  const buckets = getTrendBuckets(S.acts, UI.statRange, now);
  const bucketMax = Math.max(...buckets.map(b => b.total), 1);

  h += `<section class="card"><h2>${esc(t('stats.trendsTitle'))} <span class="mut">${esc(t('stats.daysLabel', { n: UI.statRange }))}</span></h2>`;
  h += `<div class="f"><button type="button" class="${UI.statRange === 30 ? '' : 'g'}" data-a="range" data-id="30">${esc(t('stats.daysLabel', { n: 30 }))}</button><button type="button" class="${UI.statRange === 90 ? '' : 'g'}" data-a="range" data-id="90">${esc(t('stats.daysLabel', { n: 90 }))}</button></div>`;
  h += `<div class="mut">${esc(t('stats.periodTotal', { dur: dur(periodTotal) }))}</div>`;
  h += `<div class="cols">${buckets
    .map((b, i) => {
      const rangeLbl = `${dk(b.start)} → ${dk(b.end)}`;
      return `<div title="${esc(rangeLbl)} : ${esc(dur(b.total))}"><span class="col-val">${b.total > 0 ? esc(dur(b.total)) : ''}</span><i style="height:${b.total > 0 ? Math.max(Math.round((b.total / bucketMax) * 100), 4) : 0}%"></i><span>S${i + 1}</span></div>`;
    })
    .join('')}</div></section>`;

  const weekMax = Math.max(previousWeek, currentWeek, 1);
  h += `<section class="card"><h2>${esc(t('stats.weekCompareTitle'))}</h2>`;
  h += `<div class="cat"><b>${esc(t('stats.currentWeek'))}</b><div class="bar"><i style="width:${Math.min((currentWeek / weekMax) * 100, 100)}%"></i></div><span class="mut">${dur(currentWeek)}</span></div>`;
  h += `<div class="cat"><b>${esc(t('stats.previousWeek'))}</b><div class="bar"><i style="width:${Math.min((previousWeek / weekMax) * 100, 100)}%"></i></div><span class="mut">${dur(previousWeek)}</span></div>`;
  const trendText = variation === null
    ? t('stats.trendInsufficient')
    : variation === 0
      ? t('stats.trendSame')
      : variation > 0
        ? t('stats.trendUp', { pct: Math.abs(variation) })
        : t('stats.trendDown', { pct: Math.abs(variation) });
  h += `<p class="mut">${esc(trendText)}</p></section>`;

  const dayTotals = Array(7).fill(0);
  const hourTotals = Array(24).fill(0);
  periodActs.forEach(a => {
    const d = new Date(a.start);
    const duration = Math.max(0, a.end - a.start);
    dayTotals[d.getDay()] += duration;
    hourTotals[d.getHours()] += duration;
  });
  let bestDayIdx = 0;
  for (let i = 1; i < 7; i++) if (dayTotals[i] > dayTotals[bestDayIdx]) bestDayIdx = i;
  let bestHourIdx = 0;
  for (let i = 1; i < 24; i++) if (hourTotals[i] > hourTotals[bestHourIdx]) bestHourIdx = i;
  const bestDayLabel = dayTotals[bestDayIdx] > 0
    ? new Date(2024, 0, 7 + bestDayIdx).toLocaleDateString(locale, { weekday: 'long' })
    : t('stats.notEnoughData');
  const bestHourLabel = hourTotals[bestHourIdx] > 0
    ? `${String(bestHourIdx).padStart(2, '0')}:00`
    : '—';

  const activeHabits = S.habits.filter(x => !x.archived);
  h += `<section class="card"><h2>${esc(t('stats.insightsTitle'))}</h2>`;
  h += `<p><b>${esc(bestDayLabel)}</b><span class="mut">${esc(t('stats.mostActiveDay'))}</span></p>`;
  h += `<p><b>${esc(bestHourLabel)}</b><span class="mut">${esc(t('stats.mostProductiveHour'))}</span></p>`;
  h += `<p class="mut">${esc(activeHabits.length ? t('stats.insightsTipHabits') : t('stats.insightsTipEmpty'))}</p></section>`;

  h += `<section class="card"><h2>${esc(t('stats.byCatTitle'))}</h2>`;
  h += Object.keys(cat).length
    ? Object.entries(cat)
        .sort((a, b) => b[1] - a[1])
        .map(([c, v]) => {
          const color = getCategoryColor(c, S.categoryColors, S.categories);
          return `<div class="cat"><b><i class="cat-dot" style="background:${color}" aria-hidden="true"></i>${esc(c)}</b><div class="bar"><i style="width:${(v / cm) * 100}%;background:${color}"></i></div><span class="mut">${dur(v)}</span></div>`;
        })
        .join('')
    : `<p class="mut">${esc(t('stats.noDataWeek'))}</p>`;
  h += `</section>`;

  h += `<section class="card"><h2>${esc(t('stats.habitConsistencyTitle'))}</h2>`;
  h += activeHabits.length
    ? activeHabits
        .map(x => {
          const r = days.filter(d => x.days[dk(d)]).length;
          const goal = x.goal || S.goals.habits[x.id] || 7;
          return `<div class="cat"><b>${esc(x.name)}</b><div class="bar"><i style="width:${Math.min((r / goal) * 100, 100)}%;background:var(--ok)"></i></div><span class="mut">${r}/${goal}</span></div>`;
        })
        .join('')
    : `<p class="mut">${esc(t('stats.noHabits'))}</p>`;
  h += `</section>`;

  h += `<section class="card"><h2>${esc(t('stats.catGoalsTitle'))}</h2>`;
  h += `<div class="f">${vCategoryDropdown(ctx, 'goalCat', UI.goalCategory, { opensUp: true, allowAdd: false })}<input type="number" id="goalMinutes" min="1" max="10080" placeholder="${esc(t('stats.catGoalPlaceholder'))}" aria-label="${esc(t('stats.catGoalAria'))}"><button type="button" class="g" data-a="savecatgoal">${esc(t('stats.catGoalSet'))}</button></div>`;
  h += S.categories
    .map(c => {
      const minutes = S.goals.cats[c] || 0;
      if (!minutes) return '';
      const actual = Math.round((cat[c] || 0) / 60000);
      const pct = Math.min((actual / minutes) * 100, 100);
      const color = getCategoryColor(c, S.categoryColors, S.categories);
      return `<div class="cat"><b>${esc(c)}</b><div class="bar"><i style="width:${pct}%;background:${color}"></i></div><span class="mut">${actual}/${minutes} min</span><button type="button" class="x" data-a="delcatgoal" data-value="${esc(c)}" aria-label="${esc(t('stats.catGoalRemove', { cat: c }))}">✕</button></div>`;
    })
    .join('');
  h += `</section>`;

  h += vActivityHistory(ctx);
  return h;
}
