import * as echarts from 'echarts/core';
import { BarChart, LineChart, HeatmapChart, PieChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { type AnswerEvent, computeStats, dayKey, eventClass, IDLE_MS, type StudyStats, UNFILED_CLASS } from '../studyStats';
import { watchStudyEvents } from '../studyStore';
import { onThemeChange } from '../theme';
import { loadFolderState } from '../folders';
import { chapterByNumber, chapterLabel, chapters, loadAllChapters, loadedChapters } from '../quizzes';
import type { Folder } from '../types';
import { escapeHtml } from '../dom';
import { formatTestDate, nextTest, SCHEDULE } from '../data/schedule';
import { AT_RISK, curve, examForecast, type GradePrediction, type Grades, LEECH_MIN, leeches, neededAverage, predictTests, testAverage, type TestWindow } from '../forecast';
import { participationBonus } from '../participation';
import { loadGradeRecord, saveGrade, saveParticipationPoints } from '../testGrades';
import { buildItems, parseItemId } from '../studyItems';
import type { SrsMap } from '../scheduler';
import { loadFoundationCards, loadSrsForChapters, loadTermCards } from '../srsStore';
import { mountCoach } from './statsCoach';
import { onRouteEnd } from '../routeScope';

echarts.use([
  BarChart,
  LineChart,
  HeatmapChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

const RANGE_KEY = 'frev-stats-range';
const CLASS_KEY = 'frev-stats-class';
const ALL_CLASSES = 'all';
const RANGES: { label: string; days: number | null }[] = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: 'All', days: null },
];
const SOURCE_LABELS: Record<string, string> = {
  quiz: 'Quizzes',
  cards: 'Flashcards',
  learn: 'Learn mode',
  match: 'Match',
  test: 'Test',
  write: 'Write',
  foundations: 'Foundations',
};
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtMs(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h > 0) return `${h}h ${m}m`;
  return m > 0 ? `${m}m` : `${Math.floor(ms / 1000)}s`;
}

function fmtSec(ms: number): string {
  return (ms / 1000).toFixed(1) + 's';
}

function fmtCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function localDayStart(daysAgo: number): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (daysAgo - 1));
  return d.getTime();
}

function fillDays(start: number, end: number): string[] {
  const days: string[] = [];
  const cur = new Date(start);
  cur.setHours(0, 0, 0, 0);
  const endDay = new Date(end);
  endDay.setHours(0, 0, 0, 0);
  while (cur <= endDay) {
    days.push(dayKey(cur.getTime()));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function chartColors() {
  return {
    text: cssVar('--text'),
    textDim: cssVar('--text-dim'),
    border: cssVar('--panel-border'),
    inset: cssVar('--panel-inset'),
    accent: cssVar('--accent'),
    accent18: cssVar('--accent-18'),
    accent28: cssVar('--accent-28'),
    accentStrong: cssVar('--accent-strong'),
    hi: cssVar('--hi'),
    accent2: cssVar('--accent-2'),
    correct: cssVar('--correct'),
    incorrect: cssVar('--incorrect'),
  };
}

const pctLabel = (v: number): string => `${v.toFixed(1)}%`;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Noon local on a test's ISO date (class time is not in the schedule). Built from parts: Date.parse reads it as UTC, a day early in the US. */
function examTime(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12).getTime();
}

export function renderStats(content: HTMLElement, uid: string): void {
  let savedRange: string;
  try {
    savedRange = localStorage.getItem(RANGE_KEY) ?? '30 days';
  } catch {
    savedRange = '30 days';
  }
  if (!RANGES.some((r) => r.label === savedRange)) savedRange = '30 days';

  let currentRange = savedRange;
  let currentClass = ALL_CLASSES;
  try {
    currentClass = localStorage.getItem(CLASS_KEY) ?? ALL_CLASSES;
  } catch { /* default to aggregated */ }
  let folders: Folder[] = [];
  let dataReady = false;
  let foldersReady = false;
  let chaptersReady = false; // question text for the trouble list and forecast
  let liveNow: StudyStats['live'] = null;
  let classOptionsJson = '';
  let allEvents: AnswerEvent[] = [];
  let allStats: StudyStats = computeStats([]);
  let rangedStats: StudyStats = computeStats([]);
  let pendingRender = false;
  let liveIntervalId: number | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let stopTheme: (() => void) | undefined;
  let stopWatch: (() => void) | undefined;
  let coach: { setStats(s: StudyStats, scope: string): void; destroy(): void } | undefined;
  // The exam forecast reads FSRS cards, not the answer log, so it is computed once when they load.
  const test = nextTest();
  const examMs = examTime(test.date);
  let forecastPoints: { t: number; r: number }[] = [];
  /** Null until loaded: the inputs only appear then, so an early edit cannot race the load. */
  let grades: Grades | null = null;
  let participationPoints: number | null = null;
  let participationRatio = '';
  const today = dayKey(Date.now());
  let torn = false;

  const chartInstances: Map<string, echarts.ECharts> = new Map();
  const chartPrevJson: Map<string, string> = new Map();

  content.innerHTML = `
    <div class="guide-screen stats-page">
      <div class="stats-header">
        <h1>Study statistics</h1>
        <div class="stats-filters">
          <select class="stats-class-select" id="stats-class" aria-label="Class"><option value="${ALL_CLASSES}">All classes (aggregated)</option></select>
          <div class="stats-range-row" role="group" aria-label="Date range">
            ${RANGES.map((r) => `<button type="button" class="stats-range-btn${r.label === currentRange ? ' is-active' : ''}" data-range="${escapeHtml(r.label)}">${escapeHtml(r.label)}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="stats-live-tile" role="status" id="stats-live-tile">
        <p class="loading">Loading your history…</p>
      </div>
      <div class="stats-kpis" id="stats-kpis"></div>
      <div class="stats-charts-grid" id="stats-charts-grid">
        <div class="stats-chart-card"><h3 class="stats-card-heading">Study time and accuracy per day</h3><div class="stats-chart" id="chart-daily" role="img" aria-label="Daily study minutes and accuracy"></div></div>
        <div class="stats-chart-card"><h3 class="stats-card-heading">Activity, last 26 weeks</h3><div class="stats-chart" id="chart-calendar" role="img" aria-label="Calendar heatmap of answers per day"></div></div>
        <div class="stats-chart-card"><h3 class="stats-card-heading">When you study</h3><div class="stats-chart" id="chart-weekhour" role="img" aria-label="Answers by weekday and hour"></div></div>
        <div class="stats-chart-card"><h3 class="stats-card-heading">Time by activity</h3><div class="stats-chart" id="chart-source" role="img" aria-label="Study time by source"></div></div>
        <div class="stats-chart-card stats-chart-wide"><h3 class="stats-card-heading">Accuracy by chapter, weakest first</h3><div class="stats-chart" id="chart-chapters" role="img" aria-label="Accuracy per chapter"></div></div>
        <div class="stats-chart-card stats-chart-wide">
          <h3 class="stats-card-heading">Test grades</h3>
          <div id="stats-grades-kpis"></div>
          <div class="stats-chart" id="chart-grades" role="img" aria-label="Your actual test grades beside the predicted grade for each test" hidden></div>
          <div id="stats-grades-form"><p class="hint">Loading your grades…</p></div>
          <p class="hint" id="stats-grades-note"></p>
          <p class="hint stats-grades-status" id="stats-grades-status" role="status"></p>
        </div>
        <div class="stats-chart-card stats-chart-wide">
          <h3 class="stats-card-heading">Predicted retention until Test ${test.test} (${escapeHtml(formatTestDate(test.date))})</h3>
          <div id="stats-forecast-kpis"></div>
          <div class="stats-chart" id="chart-forecast" role="img" aria-label="Predicted average recall for each day until the next test" hidden></div>
          <p class="hint" id="stats-forecast-note">Loading your review history…</p>
        </div>
        <div class="stats-chart-card stats-chart-wide" id="chart-classes-wrap" hidden>
          <h3 class="stats-card-heading">By class</h3>
          <div id="stats-classes-table"></div>
        </div>
        <div class="stats-chart-card stats-chart-wide" id="chart-sessions-wrap">
          <h3 class="stats-card-heading">Recent sessions</h3>
          <div id="stats-sessions-table"></div>
        </div>
        <div class="stats-chart-card stats-chart-wide" id="chart-trouble-wrap">
          <h3 class="stats-card-heading">Trouble spots</h3>
          <div id="stats-trouble-table"></div>
        </div>
        <div class="stats-chart-card stats-chart-wide">
          <h3 class="stats-card-heading">Leeches</h3>
          <div id="stats-leeches-table"><p class="hint">Loading your review history…</p></div>
        </div>
      </div>
      <section class="stats-coach" id="stats-coach"></section>
    </div>
  `;

  const liveTile = content.querySelector<HTMLElement>('#stats-live-tile')!;
  const kpisEl = content.querySelector<HTMLElement>('#stats-kpis')!;
  const chartsGrid = content.querySelector<HTMLElement>('#stats-charts-grid')!;
  const sessionsEl = content.querySelector<HTMLElement>('#stats-sessions-table')!;
  const troubleEl = content.querySelector<HTMLElement>('#stats-trouble-table')!;
  const forecastKpis = content.querySelector<HTMLElement>('#stats-forecast-kpis')!;
  const forecastChartEl = content.querySelector<HTMLElement>('#chart-forecast')!;
  const forecastNote = content.querySelector<HTMLElement>('#stats-forecast-note')!;
  const leechesEl = content.querySelector<HTMLElement>('#stats-leeches-table')!;
  const classSelect = content.querySelector<HTMLSelectElement>('#stats-class')!;
  const classesCard = content.querySelector<HTMLElement>('#chart-classes-wrap')!;
  const classesEl = content.querySelector<HTMLElement>('#stats-classes-table')!;
  const coachHost = content.querySelector<HTMLElement>('#stats-coach')!;
  const gradesKpis = content.querySelector<HTMLElement>('#stats-grades-kpis')!;
  const gradesChartEl = content.querySelector<HTMLElement>('#chart-grades')!;
  const gradesForm = content.querySelector<HTMLElement>('#stats-grades-form')!;
  const gradesNote = content.querySelector<HTMLElement>('#stats-grades-note')!;
  const gradesStatus = content.querySelector<HTMLElement>('#stats-grades-status')!;

  content.querySelector('.stats-range-row')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-range]');
    if (!btn) return;
    currentRange = btn.dataset.range!;
    try { localStorage.setItem(RANGE_KEY, currentRange); } catch { /* ignore */ }
    for (const b of content.querySelectorAll<HTMLElement>('.stats-range-btn')) {
      b.classList.toggle('is-active', b.dataset.range === currentRange);
    }
    recompute();
  });

  function getCutoff(): number | null {
    const r = RANGES.find((x) => x.label === currentRange);
    return r?.days != null ? localDayStart(r.days) : null;
  }

  function recompute(): void {
    const cutoff = getCutoff();
    const classes = classNames();
    if (currentClass !== ALL_CLASSES && !classes.has(currentClass)) currentClass = ALL_CLASSES;
    const scoped = currentClass === ALL_CLASSES ? allEvents : allEvents.filter((e) => classOf(e) === currentClass);
    allStats = computeStats(scoped);
    rangedStats = cutoff != null ? computeStats(scoped.filter((e) => e.t >= cutoff)) : allStats;
    // A study session spans classes, so the live tile always follows every answer.
    liveNow = (currentClass === ALL_CLASSES ? allStats : computeStats(allEvents)).live;
    renderClassFilter(classes);
    renderClasses(classes, cutoff);
    renderKpis();
    renderCharts();
    if (grades) renderGradeSummary();
    renderSessions();
    renderTrouble();
    coach?.setStats(allStats, currentClass === ALL_CLASSES ? 'all classes' : (classes.get(currentClass) ?? ''));
  }

  const classOf = (e: AnswerEvent): string =>
    eventClass(e, (chapter) => folders.find((f) => f.chapters.includes(chapter))?.id);

  /** Classes that have at least one answer, in folder order, mapped to their display names. */
  function classNames(): Map<string, string> {
    const present = new Set(allEvents.map(classOf));
    const names = new Map<string, string>();
    for (const f of folders) if (present.has(f.id)) names.set(f.id, f.name);
    if (present.has(UNFILED_CLASS)) names.set(UNFILED_CLASS, 'Unfiled');
    return names;
  }

  function selectClass(id: string): void {
    currentClass = id;
    try { localStorage.setItem(CLASS_KEY, id); } catch { /* ignore */ }
    recompute();
    renderLive();
  }

  function renderClassFilter(classes: Map<string, string>): void {
    const json = JSON.stringify([...classes]);
    if (json !== classOptionsJson) {
      classOptionsJson = json;
      classSelect.innerHTML = [[ALL_CLASSES, 'All classes (aggregated)'], ...classes]
        .map(([id, name]) => `<option value="${escapeHtml(id!)}">${escapeHtml(name!)}</option>`)
        .join('');
    }
    classSelect.value = currentClass;
    classSelect.hidden = classes.size < 2;
  }

  /** Aggregated view only: one row per class so they can be compared and drilled into. */
  function renderClasses(classes: Map<string, string>, cutoff: number | null): void {
    classesCard.hidden = currentClass !== ALL_CLASSES || classes.size < 2;
    if (classesCard.hidden) return;
    const rows = [...classes].map(([id, name]) => {
      const t = computeStats(allEvents.filter((e) => (cutoff == null || e.t >= cutoff) && classOf(e) === id)).totals;
      return `<tr>
        <td><button type="button" class="stats-class-link" data-class="${escapeHtml(id)}">${escapeHtml(name)}</button></td>
        <td>${fmtMs(t.ms)}</td><td>${t.n}</td><td>${t.n ? Math.round((t.ok / t.n) * 100) + '%' : '—'}</td>
      </tr>`;
    });
    classesEl.innerHTML = `<div class="stats-table-scroll"><table class="stats-table">
      <thead><tr><th scope="col">Class</th><th scope="col">Time</th><th scope="col">Answers</th><th scope="col">Accuracy</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>`;
  }

  function renderLive(): void {
    const live = liveNow;
    const now = Date.now();
    if (!live) {
      liveTile.innerHTML = `<span class="stats-live-idle">No active session</span>`;
      return;
    }
    const sinceLastMs = Math.min(now - live.last, IDLE_MS);
    const totalMs = live.ms + sinceLastMs;
    const countdown = IDLE_MS - (now - live.last);
    liveTile.innerHTML = `
      <div class="stats-live-active">
        <span class="stats-live-dot"></span>
        <strong>Studying now</strong>
        <span class="stats-live-sep">·</span>
        <span>${live.n} answer${live.n !== 1 ? 's' : ''}</span>
        <span class="stats-live-sep">·</span>
        <span>${fmtMs(totalMs)}</span>
        <span class="stats-live-sep stats-live-countdown-wrap">·</span>
        <span aria-live="off" id="stats-live-countdown">idle timeout in ${fmtCountdown(countdown)}</span>
      </div>
    `;
  }

  function tickLive(): void {
    if (document.visibilityState !== 'visible') return;
    const live = liveNow;
    const now = Date.now();
    if (!live) return;
    const sinceLastMs = now - live.last;
    if (sinceLastMs > IDLE_MS) {
      recompute();
      renderLive();
      return;
    }
    const countdown = IDLE_MS - sinceLastMs;
    const countdownEl = liveTile.querySelector<HTMLElement>('#stats-live-countdown');
    if (countdownEl) countdownEl.textContent = `idle timeout in ${fmtCountdown(countdown)}`;
  }

  function renderKpis(): void {
    if (!allEvents.length) {
      kpisEl.innerHTML = `<p class="hint">Answer a couple of questions and your stats appear here — they update live.</p>`;
      return;
    }
    const t = rangedStats.totals;
    const at = allStats.totals;
    const acc = t.n > 0 ? Math.round((t.ok / t.n) * 100) : 0;
    const avgSession = t.sessions > 0 ? fmtMs(t.ms / t.sessions) : '—';
    const msPerAns = t.msPerAnswer;

    kpisEl.innerHTML = `
      <div class="stats-kpi-grid">
        ${kpi('Study time', fmtMs(t.ms))}
        ${kpi('Sessions', String(t.sessions))}
        ${kpi('Avg session', avgSession)}
        ${kpi('Answers', String(t.n))}
        ${kpi('Accuracy', t.n > 0 ? acc + '%' : '—')}
        ${kpi('Avg per answer', t.n > 0 ? fmtSec(msPerAns) : '—')}
        ${kpi('Active days', String(t.activeDays))}
        ${kpi('Current streak', at.streak + (at.streak === 1 ? ' day' : ' days'))}
        ${kpi('Best streak', at.bestStreak + (at.bestStreak === 1 ? ' day' : ' days'))}
      </div>
    `;
  }

  function kpi(label: string, value: string): string {
    return `<div class="stats-kpi"><span class="stats-kpi-value">${escapeHtml(value)}</span><span class="stats-kpi-label">${escapeHtml(label)}</span></div>`;
  }

  function getOrInit(id: string): echarts.ECharts {
    if (chartInstances.has(id)) return chartInstances.get(id)!;
    const el = content.querySelector<HTMLElement>(`#${id}`)!;
    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    chartInstances.set(id, instance);
    return instance;
  }

  function setChartOption(id: string, option: echarts.EChartsCoreOption): void {
    const json = JSON.stringify(option);
    if (chartPrevJson.get(id) === json) return;
    chartPrevJson.set(id, json);
    const chart = getOrInit(id);
    chart.setOption(option, { notMerge: false });
  }

  function renderCharts(): void {
    if (document.hidden) { pendingRender = true; return; }
    const c = chartColors();
    const anim = !prefersReducedMotion();
    renderDailyChart(c, anim);
    renderCalendarChart(c, anim);
    renderWeekHourChart(c, anim);
    renderSourceChart(c, anim);
    renderChaptersChart(c, anim);
    renderForecastChart(c, anim);
    renderGradesChart(c, anim);
  }

  function renderDailyChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    const cutoff = getCutoff();
    const now = Date.now();
    const startMs = cutoff ?? (allEvents.length > 0 ? Math.min(...allEvents.map((e) => e.t)) : now - 86400000 * 30);
    const days = fillDays(startMs, now);
    const byDay = rangedStats.byDay;

    const mins = days.map((d) => +((byDay[d]?.ms ?? 0) / 60000).toFixed(1));
    const accPts: [string, number][] = days
      .filter((d) => (byDay[d]?.n ?? 0) > 0)
      .map((d) => [d, Math.round((byDay[d]!.ok / byDay[d]!.n) * 100)]);

    setChartOption('chart-daily', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
      legend: { data: ['Minutes', 'Accuracy %'], textStyle: { color: c.textDim }, top: 0 },
      grid: { left: 48, right: 52, top: 40, bottom: 44 },
      xAxis: {
        type: 'category',
        data: days,
        axisLabel: { color: c.textDim, fontSize: 10, rotate: days.length > 20 ? 30 : 0 },
        axisLine: { lineStyle: { color: c.border } },
      },
      yAxis: [
        { type: 'value', name: 'min', axisLabel: { color: c.textDim, fontSize: 10 }, splitLine: { lineStyle: { color: c.border, opacity: 0.5 } } },
        { type: 'value', name: '%', min: 0, max: 100, axisLabel: { color: c.textDim, fontSize: 10 }, splitLine: { show: false } },
      ],
      series: [
        { name: 'Minutes', type: 'bar', data: mins, itemStyle: { color: c.accent, borderRadius: [3, 3, 0, 0] }, yAxisIndex: 0 },
        { name: 'Accuracy %', type: 'line', data: accPts, yAxisIndex: 1, smooth: true, symbol: 'circle', symbolSize: 4, lineStyle: { color: c.correct }, itemStyle: { color: c.correct } },
      ],
    });
  }

  function renderCalendarChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    const now = Date.now();
    const start = now - 26 * 7 * 86400000;
    const calDays = fillDays(start, now);
    const byDay = allStats.byDay;
    const data: [string, number][] = calDays
      .filter((d) => byDay[d]?.n)
      .map((d) => [d, byDay[d]!.n]);

    const startStr = calDays[0] ?? dayKey(start);
    const endStr = dayKey(now);

    setChartOption('chart-calendar', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: {
        formatter: (p: { data?: [string, number] }) =>
          p.data ? `${p.data[0]}: ${p.data[1]} answer${p.data[1] !== 1 ? 's' : ''}` : '',
      },
      visualMap: {
        type: 'piecewise',
        show: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 4,
        pieces: [
          { min: 1, max: 5, label: '1–5', color: c.accent18 },
          { min: 6, max: 15, label: '6–15', color: c.accent28 },
          { min: 16, max: 30, label: '16–30', color: c.accent },
          { min: 31, label: '30+', color: c.accentStrong },
        ],
        textStyle: { color: c.textDim, fontSize: 10 },
      },
      calendar: {
        top: 24,
        left: 36,
        right: 16,
        bottom: 48,
        range: [startStr, endStr],
        cellSize: ['auto', 14],
        itemStyle: { borderWidth: 2, borderColor: 'transparent', color: c.inset },
        yearLabel: { show: false },
        monthLabel: { color: c.textDim, fontSize: 10 },
        dayLabel: { color: c.textDim, fontSize: 9, firstDay: 0 },
        splitLine: { show: false },
      },
      series: [{
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data,
        itemStyle: { borderRadius: 2 },
      }],
    });
  }

  function renderWeekHourChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    const bn = allStats.byHour.n;
    const bok = allStats.byHour.ok;
    const data: [number, number, number][] = [];
    for (let w = 0; w < 7; w++) {
      for (let h = 0; h < 24; h++) {
        const n = bn[w]?.[h] ?? 0;
        if (n > 0) data.push([h, w, n]);
      }
    }

    setChartOption('chart-weekhour', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: {
        formatter: (p: { data?: [number, number, number] }) => {
          if (!p.data) return '';
          const [h, w, n] = p.data;
          const ok = bok[w]?.[h] ?? 0;
          const acc = n > 0 ? Math.round((ok / n) * 100) : 0;
          return `${WEEKDAYS[w]} ${h}:00 — ${n} answers, ${acc}% correct`;
        },
      },
      grid: { left: 44, right: 16, top: 8, bottom: 32 },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${i}h`),
        axisLabel: { color: c.textDim, fontSize: 9 },
        axisLine: { lineStyle: { color: c.border } },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: WEEKDAYS,
        axisLabel: { color: c.textDim, fontSize: 10 },
        axisLine: { lineStyle: { color: c.border } },
        splitArea: { show: false },
      },
      visualMap: {
        show: false,
        min: 0,
        max: Math.max(1, ...data.map(([, , n]) => n)),
        inRange: { color: [c.border, c.accent] },
      },
      series: [{
        type: 'heatmap',
        data,
        itemStyle: { borderRadius: 2 },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: c.accent } },
      }],
    });
  }

  function renderSourceChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    const src = rangedStats.bySource;
    const keys = Object.keys(src);
    const totalMs = keys.reduce((s, k) => s + (src[k]?.ms ?? 0), 0);
    const useMs = totalMs > 0;
    const palette = [c.accent, c.hi, c.accent2, c.textDim];

    const data = keys.map((k, i) => ({
      name: SOURCE_LABELS[k] ?? k,
      value: useMs ? Math.round((src[k]?.ms ?? 0) / 60000) : (src[k]?.n ?? 0),
      itemStyle: { color: palette[i % palette.length] },
    }));

    setChartOption('chart-source', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}: ${p.value}${useMs ? ' min' : ' answers'} (${p.percent}%)`,
      },
      legend: { orient: 'vertical', right: 8, top: 'middle', textStyle: { color: c.textDim, fontSize: 11 } },
      series: [{
        type: 'pie',
        radius: ['42%', '72%'],
        center: ['38%', '50%'],
        data,
        label: { show: false },
        emphasis: { label: { show: true, fontWeight: 'bold', color: c.text } },
      }],
    });
  }

  function renderChaptersChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    const byCh = rangedStats.byChapter;
    const entries = (Object.entries(byCh) as [string, { n: number; ok: number; ms: number }][])
      .map(([chStr, b]) => ({ ch: Number(chStr), ...b, acc: b.n > 0 ? Math.round((b.ok / b.n) * 100) : 0 }))
      .filter((e) => e.n >= 5)
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 12);

    const labels = entries.map((e) => chapterLabel(chapterByNumber(e.ch), e.ch));
    const values = entries.map((e) => e.acc);

    setChartOption('chart-chapters', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        formatter: (params: { dataIndex: number }[]) => {
          const i = params[0]?.dataIndex ?? 0;
          const e = entries[i];
          if (!e) return '';
          return `${labels[i]}: ${e.acc}% (${e.n} answers, ${fmtMs(e.ms)})`;
        },
      },
      grid: { left: 140, right: 32, top: 8, bottom: 24 },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: c.textDim, fontSize: 10, formatter: (v: number) => v + '%' },
        splitLine: { lineStyle: { color: c.border, opacity: 0.5 } },
      },
      yAxis: {
        type: 'category',
        data: labels,
        axisLabel: {
          color: c.textDim,
          fontSize: 10,
          width: 130,
          overflow: 'truncate',
        },
        axisLine: { lineStyle: { color: c.border } },
      },
      series: [{
        type: 'bar',
        data: values.map((v) => ({
          value: v,
          itemStyle: { color: v >= 80 ? c.correct : v >= 60 ? c.accent : c.incorrect, borderRadius: [0, 3, 3, 0] },
        })),
        barMaxWidth: 18,
        label: { show: true, position: 'right', color: c.textDim, fontSize: 10, formatter: (p: { value: number }) => p.value + '%' },
      }],
    });
  }

  function renderForecastChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    if (!forecastPoints.length) return; // nothing to forecast yet: the note explains why, no misleading 0% line
    forecastChartEl.hidden = false; // must be laid out before echarts reads its size
    const day = (t: number): string => formatTestDate(dayKey(t));
    setChartOption('chart-forecast', {
      animation: anim,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        formatter: (p: { value: [number, number] }[]) => (p[0] ? `${day(p[0].value[0])}: ${p[0].value[1]}%` : ''),
      },
      grid: { left: 48, right: 24, top: 16, bottom: 32 },
      xAxis: {
        type: 'time',
        minInterval: 86400000,
        axisLabel: { color: c.textDim, fontSize: 10, formatter: (v: number) => day(v) },
        axisLine: { lineStyle: { color: c.border } },
      },
      // Fixed 0-100 so the line cannot auto-scale into looking better than it is.
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: c.textDim, fontSize: 10, formatter: (v: number) => v + '%' },
        splitLine: { lineStyle: { color: c.border, opacity: 0.5 } },
      },
      series: [{
        type: 'line',
        data: forecastPoints.map((p) => [p.t, Math.round(p.r * 100)]),
        showSymbol: false,
        lineStyle: { color: c.accent },
        itemStyle: { color: c.accent },
        areaStyle: { color: c.accent, opacity: 0.12 },
      }],
    });
  }

  /** Study-aware prediction for every ungraded test, from the whole answer log (never the class or range filter). */
  function gradePredictions(): Record<number, GradePrediction> {
    if (!grades) return {};
    const windows: TestWindow[] = SCHEDULE.map((u, i) => ({
      test: u.test,
      from: i ? examTime(SCHEDULE[i - 1]!.date) : examTime(u.readings[0]!.date) - 86400000,
      to: examTime(u.date),
      chapters: u.quizChapters,
    }));
    return predictTests(grades, windows, allEvents);
  }

  function renderGradesChart(c: ReturnType<typeof chartColors>, anim: boolean): void {
    if (!grades) return;
    const g = grades;
    const wasHidden = gradesChartEl.hidden;
    gradesChartEl.hidden = !Object.keys(g).length;
    if (gradesChartEl.hidden) return; // must be laid out before echarts reads its size
    const preds = gradePredictions();
    const predLabel = (t: number): string => {
      const p = preds[t];
      return p ? `~${p.grade.toFixed(1)}% (${p.low.toFixed(1)}–${p.high.toFixed(1)})` : '—';
    };
    setChartOption('chart-grades', {
      animation: anim,
      backgroundColor: 'transparent',
      // Tapping or hovering a test shows both numbers, whichever dot was hit.
      tooltip: {
        trigger: 'axis',
        formatter: (ps: { dataIndex: number }[]) => {
          const u = SCHEDULE[ps[0]?.dataIndex ?? -1];
          if (!u) return '';
          const actual = g[u.test];
          return `<strong>Test ${u.test}</strong><br/>Actual: ${actual == null ? '—' : actual + '%'}<br/>Predicted: ${predLabel(u.test)}`;
        },
      },
      legend: { data: ['Actual', 'Predicted'], textStyle: { color: c.textDim }, top: 0 },
      grid: { left: 48, right: 24, top: 40, bottom: 32 },
      xAxis: {
        type: 'category',
        data: SCHEDULE.map((u) => `Test ${u.test}`),
        axisLabel: { color: c.textDim, fontSize: 10 },
        axisLine: { lineStyle: { color: c.border } },
      },
      // Zoomed to the grades so a two-point swing is visible; 100 always on the axis.
      yAxis: {
        type: 'value',
        min: (v: { min: number }) => Math.max(0, Math.floor(v.min / 10) * 10 - 10),
        max: (v: { max: number }) => Math.max(100, Math.ceil(v.max / 10) * 10),
        axisLabel: { color: c.textDim, fontSize: 10, formatter: (v: number) => v + '%' },
        splitLine: { lineStyle: { color: c.border, opacity: 0.5 } },
      },
      series: [
        {
          name: 'Actual',
          type: 'line',
          data: SCHEDULE.map((u) => g[u.test] ?? null),
          connectNulls: true,
          symbolSize: 8,
          lineStyle: { color: c.accent },
          itemStyle: { color: c.accent },
          label: { show: true, position: 'top', color: c.text, fontSize: 11, formatter: '{c}%' },
        },
        {
          // Its own line: each test's prediction stays put when its grade comes in.
          name: 'Predicted',
          type: 'line',
          data: SCHEDULE.map((u) => (preds[u.test] ? Math.round(preds[u.test]!.grade * 10) / 10 : null)),
          connectNulls: true,
          symbolSize: 6,
          lineStyle: { color: c.textDim, type: 'dashed' },
          itemStyle: { color: c.textDim },
        },
      ],
    });
    if (wasHidden) chartInstances.get('chart-grades')?.resize();
  }

  /** One row per test. Its input appears on test day; the prediction shows before then and stays beside the grade after. */
  function renderGradesForm(): void {
    const g = grades!;
    gradesForm.innerHTML = `<div class="stats-grade-list">${SCHEDULE.map((u) => {
      const label = `<span class="stats-grade-label"><strong>Test ${u.test}</strong><small>${escapeHtml(formatTestDate(u.date))}</small><small class="stats-grade-proj" data-proj="${u.test}"></small></span>`;
      if (u.date > today) return `<div class="stats-grade-row is-future">${label}</div>`;
      return `<label class="stats-grade-row">${label}<span class="stats-grade-input"><input type="number" inputmode="decimal" min="0" max="120" step="any" placeholder="—" data-test="${u.test}" value="${g[u.test] ?? ''}" aria-label="Test ${u.test} grade, percent" />%</span></label>`;
    }).join('')}
      <label class="stats-grade-row"><span class="stats-grade-label"><strong>Current participation</strong><small>Earned / possible</small></span><span class="stats-grade-input"><input type="text" placeholder="20/27" data-participation value="${escapeHtml(participationRatio)}" aria-label="Current participation, earned points / possible points" aria-describedby="stats-participation-help" /></span></label>
    </div><p class="hint" id="stats-participation-help">Enter participation as earned/possible (for example, 20/27 displays as 74.1% participation and +7.4 extra percentage points). Calculations keep full precision; displayed results use one decimal place. The seven tests make up 100% of the base grade; participation adds up to 10 extra percentage points. Use the higher of your Top Hat or attendance rate. The projection uses your current rate, which may change. Clear the box if unknown.</p>`;
    renderGradeSummary();
  }

  /** Why the prediction says what it says, in plain words. */
  function predictionNote(p: GradePrediction, test: number): string {
    const pts = (v: number): string => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
    const record = p.checked
      ? ` Earlier predictions, checked against your ${p.checked} grade${p.checked === 1 ? '' : 's'}, ran ${Math.abs(p.bias) < 0.5 ? 'about right' : p.bias > 0 ? 'low' : 'high'}, so it moves ${pts(p.bias)} and the range is as wide as they were off.`
      : '';
    return `Test ${test} prediction starts from your past grades, then ${pts(p.accEffect)} for quiz accuracy on its chapters (${Math.round(p.effort.acc)}% vs your past tests) and ${pts(p.effortEffect)} for study time (about ${Math.round(p.effort.minutes)} min by test day, going by how your studying built up before past tests).${record}`;
  }

  function renderGradeSummary(): void {
    const g = grades!;
    const preds = gradePredictions();
    for (const el of gradesForm.querySelectorAll<HTMLElement>('[data-proj]')) {
      const p = preds[Number(el.dataset.proj)];
      el.textContent = p ? `predicted ~${p.grade.toFixed(1)}% (${p.low.toFixed(1)}–${p.high.toFixed(1)})` : el.closest('.is-future') ? 'upcoming' : '';
    }
    for (const input of gradesForm.querySelectorAll<HTMLInputElement>('input[data-test]')) {
      input.closest('.stats-grade-row')!.classList.toggle('is-missing', g[Number(input.dataset.test)] == null);
    }
    const missing = SCHEDULE.filter((u) => u.date <= today && g[u.test] == null).map((u) => `Test ${u.test}`);
    const nudge = missing.length ? `No grade yet for ${missing.join(', ')}. Enter it when you get it back.` : '';
    const tests = Object.keys(g).map(Number).sort((a, b) => a - b);
    if (!tests.length) {
      gradesKpis.innerHTML = '';
      gradesNote.textContent = nudge || 'Each test gets a box here on its test day. The trend and what you need on the rest show up once you enter a grade.';
      return;
    }
    const last = tests[tests.length - 1]!;
    const next = SCHEDULE.find((u) => u.date > today && g[u.test] == null);
    const nextPred = next ? preds[next.test] : undefined;
    const left = SCHEDULE.length - tests.length;
    // Every ungraded test filled with its prediction, then graded like the course: lowest dropped.
    const projected = left && SCHEDULE.every((u) => g[u.test] != null || preds[u.test]) ? testAverage(SCHEDULE.map((u) => g[u.test] ?? preds[u.test]!.grade)) : null;
    const average = testAverage(tests.map((t) => g[t]!))!;
    // Once every test is graded the test average is final, and participation still goes on top.
    const final = left ? projected : average;
    gradesKpis.innerHTML = `<div class="stats-kpi-grid">
      ${kpi(tests.length > 1 ? 'Test average (lowest dropped)' : 'Test average', pctLabel(average))}
      ${kpi('Current grade', participationPoints == null ? 'Enter participation' : pctLabel(average + participationPoints))}
      ${kpi(`Latest (Test ${last})`, pctLabel(g[last]!))}
      ${nextPred && next ? kpi(`Test ${next.test} predicted`, `~${nextPred.grade.toFixed(1)}% (${nextPred.low.toFixed(1)}–${nextPred.high.toFixed(1)})`) : ''}
      ${projected != null ? kpi('Projected final average', `~${pctLabel(projected)}`) : ''}
      ${final != null ? kpi('Projected with participation', participationPoints == null ? 'Enter participation' : `~${pctLabel(final + participationPoints)}`) : ''}
    </div>`;
    const targets = [90, 80, 70];
    const needed = targets.map((target) => {
      const n = neededAverage(g, SCHEDULE.length, target)!;
      return n > 100 ? 'out of reach' : n <= 0 ? 'locked in' : pctLabel(n);
    });
    gradesNote.textContent = [
      left ? `To finish with a test average of ${targets.join(' / ')}, you need ${needed.join(' / ')} on the ${left} test${left === 1 ? '' : 's'} left.` : '',
      nextPred ? predictionNote(nextPred, next!.test) : 'The prediction appears once a graded test has study history behind it.',
      'Assumes every test counts the same and your lowest test is dropped. The range is where about 4 in 5 grades should land, so treat the prediction as a guide, not a promise.',
      participationPoints == null ? 'Enter your current participation as earned/possible to include extra credit in the projection.' : `Participation is ${pctLabel(participationPoints * 10)}, adding +${participationPoints.toFixed(1)} percentage points to the test average (display rounded; calculated at full precision). Your participation rate may change before the course ends.`,
      nudge,
    ].filter(Boolean).join(' ');
  }

  gradesForm.addEventListener('change', (e) => {
    const participationInput = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-participation]');
    if (participationInput && grades) {
      const prev = participationPoints;
      const prevRatio = participationRatio;
      const ratio = participationInput.value.trim();
      const value = participationBonus(ratio);
      if (ratio !== '' && value == null) {
        participationInput.value = prevRatio;
        gradesStatus.textContent = 'Participation: enter earned/possible with a positive total and earned points from 0 to that total, or clear the box.';
        return;
      }
      gradesStatus.textContent = '';
      if (ratio === prevRatio) return;
      participationPoints = value;
      participationRatio = ratio;
      renderGradeSummary();
      saveParticipationPoints(uid, value, ratio).catch((err) => {
        console.error('Failed to save participation points', err);
        if (torn || participationRatio !== ratio) return;
        participationPoints = prev;
        participationRatio = prevRatio;
        participationInput.value = prevRatio;
        renderGradeSummary();
        gradesStatus.textContent = 'Could not save participation points. Check your connection and enter them again.';
      });
      return;
    }
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-test]');
    if (!input || !grades) return;
    const g = grades;
    const test = Number(input.dataset.test);
    const prev = g[test] ?? null;
    const value = input.value.trim() === '' ? null : Number(input.value);
    if (input.validity.badInput || (value != null && !(value >= 0 && value <= 120))) {
      input.value = prev == null ? '' : String(prev);
      gradesStatus.textContent = `Test ${test}: enter a percent from 0 to 120, or clear the box.`;
      return;
    }
    gradesStatus.textContent = '';
    if (value === prev) return;
    const apply = (v: number | null): void => {
      if (v == null) delete g[test];
      else g[test] = v;
      renderGradeSummary();
      renderGradesChart(chartColors(), !prefersReducedMotion());
    };
    apply(value);
    saveGrade(uid, test, value).catch((err) => {
      console.error('Failed to save test grade', err);
      if (torn || (g[test] ?? null) !== value) return;
      input.value = prev == null ? '' : String(prev);
      apply(prev);
      gradesStatus.textContent = `Could not save Test ${test}'s grade. Check your connection and enter it again.`;
    });
  });

  function renderSessions(): void {
    const sessions = [...allStats.sessions].reverse().slice(0, 10);
    if (!sessions.length) {
      sessionsEl.innerHTML = `<p class="hint">No sessions yet.</p>`;
      return;
    }
    sessionsEl.innerHTML = `
      <div class="stats-table-scroll">
        <table class="stats-table">
          <thead><tr><th scope="col">Date &amp; time</th><th scope="col">Duration</th><th scope="col">Answers</th><th scope="col">Accuracy</th></tr></thead>
          <tbody>
            ${sessions.map((s) => {
              const d = new Date(s.start);
              const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
              const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
              const acc = s.n > 0 ? Math.round((s.ok / s.n) * 100) : 0;
              return `<tr>
                <td>${escapeHtml(dateStr + ' ' + timeStr)}</td>
                <td>${fmtMs(s.ms)}</td>
                <td>${s.n}</td>
                <td>${acc}%</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTrouble(): void {
    const hardest = allStats.hardest;
    if (!hardest.length) {
      troubleEl.innerHTML = `<p class="hint">Answer a couple of questions and your stats appear here — they update live.</p>`;
      return;
    }

    const rows = hardest.map((item) => {
      const missRate = item.n > 0 ? Math.round((item.miss / item.n) * 100) : 0;
      let promptHtml: string;
      let linkHref = '';

      if (item.c !== undefined) {
        const chapter = chapterByNumber(item.c);
        let found: { prompt: string } | undefined;
        if (chapter) {
          for (const sec of chapter.sections) {
            for (const q of sec.questions) {
              if (`${sec.id}__${q.number}` === item.k) { found = q; break; }
            }
            if (found) break;
          }
        }
        promptHtml = found ? escapeHtml(found.prompt) : '<em>(unknown question)</em>';
        linkHref = `#/quiz/${item.c}`;
      } else {
        const srcLabel = SOURCE_LABELS[item.s] ?? item.s;
        promptHtml = `${escapeHtml(srcLabel)}: ${escapeHtml(item.k)}`;
      }

      return `<tr>
        <td>${linkHref ? `<a href="${escapeHtml(linkHref)}">${promptHtml}</a>` : promptHtml}</td>
        <td>${item.n}</td>
        <td>${missRate}%</td>
      </tr>`;
    });

    troubleEl.innerHTML = `
      <div class="stats-table-scroll">
        <table class="stats-table">
          <thead><tr><th scope="col">Question</th><th scope="col">Attempts</th><th scope="col">Miss rate</th></tr></thead>
          <tbody>${rows.join('')}</tbody>
        </table>
      </div>
    `;
  }

  /** How a leech reads in the list: a question stem, a word, or a drill. */
  function leechLabel(id: string, stems: Map<string, string>): string {
    if (id.startsWith('t:')) return escapeHtml('Word bank: ' + id.slice(2).replace('|', ' — '));
    if (id.startsWith('f:')) return escapeHtml('Foundations: ' + id.slice(2));
    const { chapter, sectionId, number } = parseItemId(id);
    // Quiz-only questions (figures, tables) have cards, so fall back to the quiz prompt.
    const prompt =
      stems.get(id) ?? chapterByNumber(chapter)?.sections.find((s) => s.id === sectionId)?.questions.find((q) => q.number === number)?.prompt;
    return `<a href="#/quiz/${chapter}">${prompt ? escapeHtml(prompt) : '<em>(unknown question)</em>'}</a>`;
  }

  /** The exam forecast and the leech list, from every FSRS card. Runs once, when the cards arrive. */
  function renderSrsPanels(cards: SrsMap): void {
    const items = buildItems(loadedChapters());
    const perChapter: Record<number, number> = {};
    for (const it of items) perChapter[it.chapter] = (perChapter[it.chapter] ?? 0) + 1;
    const stems = new Map(items.map((it) => [it.id, it.stem]));
    // The forecast's universe is exactly what buildItems emits, so score only cards inside it.
    const itemCards: SrsMap = {};
    for (const [id, card] of Object.entries(cards)) if (stems.has(id)) itemCards[id] = card;

    const now = Date.now();
    const f = examForecast(itemCards, perChapter, test.quizChapters, examMs, now);
    if (examMs <= now) {
      forecastNote.textContent = `Test ${test.test} (${formatTestDate(test.date)}) is behind you, so there is nothing left to forecast.`;
    } else if (!f.seen) {
      forecastNote.textContent = `No review history for Test ${test.test}'s chapters yet. Answer some quiz questions and the forecast appears here.`;
    } else {
      forecastPoints = curve(itemCards, perChapter, test.quizChapters, now, examMs);
      forecastKpis.innerHTML = `<div class="stats-kpi-grid">
        ${kpi('Recall on exam day', Math.round(f.recall * 100) + '%')}
        ${kpi('Items seen', `${f.seen} / ${f.total}`)}
        ${kpi(`At risk (under ${Math.round(AT_RISK * 100)}%)`, String(f.atRisk))}
      </div>`;
      forecastNote.textContent = 'If you stopped studying today. Items you have not answered yet count as 0%, so coverage moves this as much as memory does.';
    }

    const worst = leeches(cards);
    if (!worst.length) {
      leechesEl.innerHTML = `<p class="hint">No leeches. Nothing has been forgotten ${LEECH_MIN} or more times.</p>`;
      return;
    }
    leechesEl.innerHTML = `
      <p class="hint">Forgotten ${LEECH_MIN}+ times, worst first. Worth rewriting the prompt or adding a mnemonic.</p>
      <div class="stats-table-scroll">
        <table class="stats-table">
          <thead><tr><th scope="col">Item</th><th scope="col">Lapses</th><th scope="col">Reviews</th></tr></thead>
          <tbody>${worst.slice(0, 20).map(({ id, card }) => `<tr><td>${leechLabel(id, stems)}</td><td>${card.lapses}</td><td>${card.reps}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    `;
  }

  /** Renders once both the events and the folder list (needed to name classes) have arrived. */
  function refresh(): void {
    if (!dataReady || !foldersReady || !chaptersReady) return;
    if (document.hidden) { pendingRender = true; return; }
    recompute();
    renderLive();
  }

  classSelect.addEventListener('change', () => selectClass(classSelect.value));
  classesEl.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-class]')?.dataset.class;
    if (id) selectClass(id);
  });

  stopWatch = watchStudyEvents((events) => {
    allEvents = events;
    dataReady = true;
    refresh();
  });
  loadAllChapters()
    .catch((err) => console.error('Failed to load chapters', err))
    .finally(() => {
      chaptersReady = true;
      refresh();
    });
  loadFolderState(uid, chapters.map((c) => c.chapter))
    .then((state) => { folders = state.folders; })
    .catch((err) => console.error('Failed to load classes', err))
    .finally(() => {
      foldersReady = true;
      refresh();
    });

  // The shards are memoised by srsStore, so this is free once the menu or a study mode has loaded them.
  Promise.all([loadSrsForChapters(uid, chapters.map((c) => c.chapter)), loadTermCards(uid), loadFoundationCards(uid), loadAllChapters()])
    .then(([itemCards, termCards, drillCards]) => {
      if (torn) return;
      renderSrsPanels({ ...itemCards, ...termCards, ...drillCards });
      // A hidden tab cannot size a canvas: onVisibility redraws everything, this chart included.
      if (document.hidden) pendingRender = true;
      else renderForecastChart(chartColors(), !prefersReducedMotion());
    })
    .catch((err) => {
      console.error('Failed to load review cards', err);
      if (torn) return;
      forecastNote.textContent = 'Could not load your review history.';
      leechesEl.innerHTML = `<p class="hint">Could not load your review history.</p>`;
    });

  loadGradeRecord(uid)
    .then((loaded) => {
      if (torn) return;
      grades = loaded.grades;
      participationPoints = loaded.participationPoints;
      participationRatio = loaded.participationRatio;
      renderGradesForm();
      if (document.hidden) pendingRender = true;
      else renderGradesChart(chartColors(), !prefersReducedMotion());
    })
    .catch((err) => {
      console.error('Failed to load test grades', err);
      if (!torn) gradesForm.innerHTML = `<p class="hint">Could not load your grades.</p>`;
    });

  liveIntervalId = window.setInterval(tickLive, 1000);

  const onVisibility = (): void => {
    if (document.visibilityState === 'visible' && pendingRender) {
      pendingRender = false;
      refresh();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  resizeObserver = new ResizeObserver(() => {
    for (const chart of chartInstances.values()) chart.resize();
  });
  resizeObserver.observe(chartsGrid);

  const onTheme = (): void => {
    renderCharts();
  };
  stopTheme = onThemeChange(onTheme);

  coach = mountCoach(coachHost, uid);

  function teardown(): void {
    torn = true;
    stopWatch?.();
    window.clearInterval(liveIntervalId);
    resizeObserver?.disconnect();
    stopTheme?.();
    document.removeEventListener('visibilitychange', onVisibility);
    for (const chart of chartInstances.values()) chart.dispose();
    chartInstances.clear();
    coach?.destroy();
  }

  onRouteEnd(teardown);
}
