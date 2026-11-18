import { Rating } from 'ts-fsrs';
import type { User } from 'firebase/auth';
import { ALPHABET, COUNTING, COUNTING_REFERENCE, DECLENSIONS, NOUNS, SOAP_NOTES, TRANSLITERATION } from '../data/foundations';
import { escapeHtml as esc } from '../dom';
import { drillCardId, isDue, reviewCard, type SrsMap } from '../scheduler';
import { answerCard, loadFoundationCards, saveSrsBatch } from '../srsStore';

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
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const tabsHtml = () => `<nav class="guide-tabs" aria-label="Lessons">${lessons.map((l,i)=>`<button class="guide-tab${i===active?' is-active':''}" data-lesson="${i}" aria-current="${i===active?'step':'false'}">${esc(l.title)}</button>`).join('')}${mode === 'declensions' ? `<button class="guide-tab${active===lessons.length?' is-active':''}" data-lesson="${lessons.length}" aria-current="${active===lessons.length?'step':'false'}">5. Table</button>` : ''}</nav>`;
  function render(): void {
    if (mode === 'declensions' && active === lessons.length) {
      root.innerHTML = `<main class="guide-screen foundations-screen"><a href="#/" class="back-link">&larr; Home</a><h1>${title}</h1>${tabsHtml()}<div id="declension-worksheet"></div></main>`;
      root.querySelectorAll<HTMLElement>('[data-lesson]').forEach(btn=>btn.addEventListener('click',()=>selectLesson(Number(btn.dataset.lesson))));
      const worksheet = root.querySelector<HTMLElement>('#declension-worksheet')!;
      void import('./quiz').then(({ renderQuiz }) => renderQuiz(worksheet, 0.7, user, true)).catch(err => {
        console.error('Failed to load Chapter 0.7 worksheet', err);
        worksheet.innerHTML = '<p class="hint">Could not load the worksheet. Try again.</p>';
      });
      return;
    }
    const lesson = lessons[active]!;
    const drill = queue[index];
    shownAt = Date.now(); // answer latency runs from the prompt appearing to the answer being submitted
    const count = lesson.drills.filter(d => mastered.has(drillCardId(lesson.id, d.id))).length;
    root.innerHTML = `<main class="guide-screen foundations-screen">
      <a href="#/" class="back-link">&larr; Home</a>
      <p class="foundation-eyebrow">Med terms: learn, try, review</p>
      <h1>${title}</h1>
      <p class="subtitle">${subtitle}</p>
      ${tabsHtml()}
      <section class="foundation-lesson"><h2>${esc(lesson.title)}</h2>${lesson.teaching.map(t=>`<p>${esc(t)}</p>`).join('')}
      <div class="worked-example"><strong>Worked example</strong><p>${esc(lesson.example)}</p></div>
      <p class="hint">Source: ${esc(lesson.source)}</p></section>
      <section class="foundation-practice" aria-label="Practice">
      <div class="foundation-progress"><strong>${count} / ${lesson.drills.length} mastered</strong><span>Saved to your account</span></div>
      <progress value="${count}" max="${lesson.drills.length}" aria-label="Lesson mastery"></progress>
      ${drill ? `<p class="hint">Question ${index+1} of ${queue.length}</p><h2>${esc(drill.prompt)}</h2>
      <form id="drill-form"><label for="drill-answer">Your answer</label><div class="answer-row"><input id="drill-answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required><button class="btn btn-primary" type="submit">Check answer</button></div></form>
      <details class="foundation-hint"><summary>Show a hint</summary><p>${esc(drill.hint)}</p></details>
      <div id="drill-feedback" role="status" aria-live="polite"></div>
      <button id="drill-next" class="btn btn-primary" hidden>Next question →</button>` : `<h2>Practice complete</h2><p>${missed.size ? `${missed.size} question${missed.size===1?' needs':'s need'} another look. Review them while the lesson is fresh.` : 'You completed this round. Keep going or try the lesson again.'}</p>
      ${missed.size?'<button id="retry-missed" class="btn btn-primary">Retry missed questions</button>':''}<button id="restart" class="btn btn-ghost">Practice all again</button>${active < lessons.length-1?'<button id="next-lesson" class="btn btn-primary">Next lesson →</button>':''}`}
      </section>
      <details class="foundation-reference"><summary>${referenceTitle}</summary>
      <div class="guide-table-scroll"><table class="guide-table"><thead><tr>${referenceHeadings.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${reference.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
    </main>`;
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
      root.querySelector('#drill-feedback')!.innerHTML = `<div class="foundation-result ${correct?'correct':'incorrect'}"><strong>${correct?'Correct':'Not yet'}</strong><p>${!correct?`Answer: <strong>${esc(drill.answers[0]!)}</strong>. `:''}${esc(drill.explanation)}</p></div>`;
      const now = lesson.drills.filter(d=>mastered.has(drillCardId(lesson.id, d.id))).length;
      root.querySelector('progress')!.value = now;
      root.querySelector('.foundation-progress strong')!.textContent = `${now} / ${lesson.drills.length} mastered`;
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
