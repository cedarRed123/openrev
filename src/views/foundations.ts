import { Rating } from 'ts-fsrs';
import type { User } from 'firebase/auth';
import { ALPHABET, COUNTING, COUNTING_REFERENCE, DECLENSIONS, NOUNS, SOAP_NOTES, TRANSLITERATION } from '../data/foundations';
import { escapeHtml as esc } from '../dom';
import { drillCardId, isDue, reviewCard, type SrsMap } from '../scheduler';
import { answerCard, loadFoundationCards, saveSrsBatch } from '../srsStore';
import { iconArrowRight } from '../icons';
import { flaps } from '../ui/flaps';
import './foundations.css';

/**
 * The four "labs" (medical term, declension, counting, SOAP notes). A lesson is read on the left,
 * practised on the right; progress is saved to the account through the review scheduler (srsStore).
 */
export async function renderFoundations(root: HTMLElement, mode: 'transliteration' | 'declensions' | 'counting' | 'soap', user: User): Promise<void> {
  const uid = user.uid;
  const lessons = mode === 'declensions' ? DECLENSIONS : mode === 'counting' ? COUNTING : mode === 'soap' ? SOAP_NOTES : TRANSLITERATION;
  const title = mode === 'declensions' ? 'Declension lab' : mode === 'counting' ? 'Counting lab' : mode === 'soap' ? 'SOAP notes lab' : 'Medical term lab';
  const subtitle = mode === 'declensions'
    ? 'Learn to read a noun’s dictionary entry, then identify its role in a phrase.'
    : mode === 'counting'
      ? 'Read Roman numerals and Greek and Latin number forms used in medicine and chemistry.'
      : mode === 'soap'
        ? 'Learn what each SOAP section records, then locate signs and plans in sample notes.'
        : 'Practice transliteration, term construction, diagnostic language, and chemical components.';
  const reference = mode === 'declensions' ? NOUNS : mode === 'counting' ? COUNTING_REFERENCE : mode === 'soap' ? [['S', 'Subjective', 'Patient-reported symptoms and history'], ['O', 'Objective', 'Observed or measured findings'], ['A', 'Assessment', 'Clinical interpretation or working diagnosis'], ['P', 'Plan', 'Tests, treatment, advice, and follow-up']] : ALPHABET;
  const referenceTitle = mode === 'declensions' ? 'Dictionary entries and endings' : mode === 'counting' ? 'Counting forms reference' : mode === 'soap' ? 'SOAP section reference' : 'Greek alphabet reference';
  const referenceHeadings = mode === 'declensions' ? ['Nominative','Genitive','Gender','Declension','Stem','Meaning'] : mode === 'counting' ? ['System','Form','Meaning'] : mode === 'soap' ? ['Letter','Stands for','Usually includes'] : ['Greek','Name','Medical spelling'];
  const cards = await loadFoundationCards(uid);
  // One-time move of the old device-local mastered list onto the account: every drill it names that has
  // no card yet becomes a card reviewed as Good, so nobody's progress resets. The old key goes only
  // once the write lands, so a failed write retries next visit.
  const legacyKey = `frev-foundations-v1-${uid}-${mode}`;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(legacyKey) ?? 'null');
    if (Array.isArray(saved)) {
      const old = new Set<unknown>(saved);
      const seeded: SrsMap = {};
      // Strict: if the shard cannot be read, skip this visit rather than seed over real review history.
      const have = await loadFoundationCards(uid, true);
      for (const l of lessons) for (const d of l.drills) {
        const id = drillCardId(l.id, d.id);
        if (old.has(`${l.id}/${d.id}`) && !have[id]) seeded[id] = reviewCard(undefined, Rating.Good);
      }
      Object.assign(cards, seeded);
      // Not awaited: offline, a Firestore write stays pending and must not hold the page on its skeleton.
      saveSrsBatch(uid, seeded).then(() => localStorage.removeItem(legacyKey)).catch(err => console.error('Failed to migrate foundations progress', err));
    }
  } catch { /* A damaged local record must not block studying. */ }
  // Mastered = reviewed and not yet due, so it lapses as FSRS says. Within a visit the learner's own
  // answer wins instead: a miss is still scheduled a day out (not due), but must not read as mastered.
  const mastered = new Set(Object.keys(cards).filter(id => !isDue(cards[id])));
  let shownAt = 0;
  let active = 0;
  let index = 0;
  let queue = lessons[0]!.drills;
  let checked = false;
  let missed = new Set<string>();
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const head = () => `<header class="sign fd-head"><div><p class="sign-where">Med terms: learn, try, review</p><h1>${title}</h1><p>${subtitle}</p></div><div class="sign-actions"><a href="#/" class="backlink">${iconArrowRight}Home</a></div></header>`;
  const tabsHtml = () => `<nav class="fd-tabs" aria-label="Lessons"><div class="tabs">${lessons.map((l,i)=>`<button type="button" data-lesson="${i}" aria-pressed="${i===active}"><span class="fd-tab-n">${i+1}</span>${esc(l.title.replace(/^\d+\.\s*/, ''))}</button>`).join('')}${mode === 'declensions' ? `<button type="button" data-lesson="${lessons.length}" aria-pressed="${active===lessons.length}"><span class="fd-tab-n">5</span>Table</button>` : ''}</div></nav>`;
  function render(): void {
    if (mode === 'declensions' && active === lessons.length) {
      root.innerHTML = `<div class="view fd-view">${head()}${tabsHtml()}<div id="declension-worksheet"></div></div>`;
      root.querySelectorAll<HTMLElement>('[data-lesson]').forEach(btn=>btn.addEventListener('click',()=>selectLesson(Number(btn.dataset.lesson))));
      const worksheet = root.querySelector<HTMLElement>('#declension-worksheet')!;
      void import('./quiz').then(({ renderQuiz }) => renderQuiz(worksheet, 0.7, user, true)).catch(err => {
        console.error('Failed to load Chapter 0.7 worksheet', err);
        worksheet.innerHTML = '<div class="callout callout--bad" role="alert">Could not load the worksheet. Try again.</div>';
      });
      return;
    }
    const lesson = lessons[active]!;
    const drill = queue[index];
    shownAt = Date.now(); // answer latency runs from the prompt appearing to the answer being submitted
    const count = lesson.drills.filter(d => mastered.has(drillCardId(lesson.id, d.id))).length;
    const pct = lesson.drills.length ? Math.round(count / lesson.drills.length * 100) : 0;
    root.innerHTML = `<div class="view view--wide fd-view">
      ${head()}
      ${tabsHtml()}
      <div class="grid fd-grid">
      <section class="panel col-7 fd-lesson"><p class="fd-kicker">Lesson ${active + 1} of ${lessons.length}</p><h2>${esc(lesson.title)}</h2>
      <div class="reading">${lesson.teaching.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
      <div class="fd-example"><strong>Worked example</strong><p>${esc(lesson.example)}</p></div>
      <p class="help">Source: ${esc(lesson.source)}</p></section>
      <section class="panel panel--sign col-5 fd-practice" aria-label="Practice">
      <div class="fd-progress"><div class="figure"><span id="fd-count">${flaps(`${count}/${lesson.drills.length}`, 'md', `${count} of ${lesson.drills.length} mastered`)}</span><small>mastered, saved to your account</small></div></div>
      <div class="gauge" role="progressbar" aria-label="Lesson mastery" aria-valuemin="0" aria-valuemax="${lesson.drills.length}" aria-valuenow="${count}"><i style="--v:${pct}%"></i></div>
      ${drill ? `<p class="fd-qn dim">Question ${index+1} of ${queue.length}</p><h2 class="fd-prompt">${esc(drill.prompt)}</h2>
      <form id="drill-form" class="fd-form"><label for="drill-answer" class="visually-hidden">Your answer</label><div class="fd-answer-row"><input id="drill-answer" class="textbox" placeholder="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required><button class="button button--signal" type="submit">Check answer</button></div></form>
      <details class="fd-hint"><summary>Show a hint</summary><p>${esc(drill.hint)}</p></details>
      <div id="drill-feedback" role="status" aria-live="polite"></div>
      <button type="button" id="drill-next" class="button button--signal" hidden>Next question</button>` : `<h2 class="fd-prompt">Practice complete</h2><p>${missed.size ? `${missed.size} question${missed.size===1?' needs':'s need'} another look. Review them while the lesson is fresh.` : 'You completed this round. Keep going or try the lesson again.'}</p>
      <div class="line">${missed.size?'<button type="button" id="retry-missed" class="button button--signal">Retry missed questions</button>':''}<button type="button" id="restart" class="button">Practice all again</button>${active < lessons.length-1?'<button type="button" id="next-lesson" class="button button--go">Next lesson</button>':''}</div>`}
      </section>
      <details class="panel fd-reference"><summary>${referenceTitle}</summary>
      <div class="table-scroll"><table class="grid-table"><thead><tr>${referenceHeadings.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${reference.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
      </div>
    </div>`;
    root.querySelectorAll<HTMLElement>('[data-lesson]').forEach(btn=>btn.addEventListener('click',()=>selectLesson(Number(btn.dataset.lesson))));
    root.querySelector('#drill-form')?.addEventListener('submit',e=>{
      e.preventDefault(); if (!drill || checked) return;
      const input = root.querySelector<HTMLInputElement>('#drill-answer')!;
      if (!input.value.trim()) return;
      checked = true;
      const correct = drill.answers.some(a=>norm(a)===norm(input.value));
      const id = drillCardId(lesson.id, drill.id);
      if (correct) mastered.add(id); else { missed.add(drill.id); mastered.delete(id); }
      void answerCard(id, correct, { s: 'foundations', k: id, ms: Date.now() - shownAt });
      root.querySelector('#drill-feedback')!.innerHTML = `<div class="callout ${correct?'callout--good':'callout--bad'} fd-result"><div><strong>${correct?'Correct':'Not yet'}</strong><p>${!correct?`Answer: <strong>${esc(drill.answers[0]!)}</strong>. `:''}${esc(drill.explanation)}</p></div></div>`;
      input.classList.add(correct ? 'textbox--good' : 'textbox--bad');
      const now = lesson.drills.filter(d=>mastered.has(drillCardId(lesson.id, d.id))).length;
      const bar = root.querySelector<HTMLElement>('.gauge')!;
      bar.setAttribute('aria-valuenow', String(now));
      bar.querySelector<HTMLElement>('i')!.style.setProperty('--v', (lesson.drills.length ? Math.round(now / lesson.drills.length * 100) : 0) + '%');
      root.querySelector('#fd-count')!.innerHTML = flaps(`${now}/${lesson.drills.length}`, 'md', `${now} of ${lesson.drills.length} mastered`);
      input.disabled = true;
      root.querySelector<HTMLButtonElement>('#drill-form button')!.disabled = true;
      const next = root.querySelector<HTMLButtonElement>('#drill-next')!; next.hidden = false; next.focus();
    });
    root.querySelector('#drill-next')?.addEventListener('click',()=>{index++;checked=false;render();root.querySelector<HTMLInputElement>('#drill-answer')?.focus();});
    root.querySelector('#retry-missed')?.addEventListener('click',()=>{queue=lesson.drills.filter(d=>missed.has(d.id));missed=new Set();index=0;checked=false;render();});
    root.querySelector('#restart')?.addEventListener('click',()=>selectLesson(active));
    root.querySelector('#next-lesson')?.addEventListener('click',()=>selectLesson(active+1));
  }
  function selectLesson(i: number): void {active=i;index=0;checked=false;missed=new Set();queue=lessons[i]?.drills ?? [];render();}
  render();
}
