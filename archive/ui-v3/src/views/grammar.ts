import { GRAMMAR, type GrammarTable } from '../data/grammar';
import { escapeHtml } from '../dom';
import { iconArrowRight } from '../icons';
import './grammar.css';

const TAB_KEY = 'frev-quiz-grammar-tab';

/**
 * Reference guide for the grammar behind the terminology. Every table with an
 * answer column can be flipped into self-test mode, so the same chart doubles as
 * a drill instead of needing a separate quiz.
 * Layout: a title slab, a slab holding the section tabs and the self-test switch, then the
 * section's summary, its figures (kept in a side column that stays in view) and its tables.
 */
export function renderGrammar(root: HTMLElement, only?: string): void {
  const saved = only ?? localStorage.getItem(TAB_KEY);
  let activeId = GRAMMAR.some((s) => s.id === saved) ? saved! : GRAMMAR[0]!.id;
  let testing = false;

  root.innerHTML = `
    <div class="view gr-view">
      <header class="sign">
        <div>
          <p class="sign-where">Reference guide</p>
          <h1>${activeId === 'spine-sacrum' ? 'Spine &amp; sacrum levels' : 'Latin &amp; Greek grammar'}</h1>
          <p class="gr-subtitle">${activeId === 'spine-sacrum' ? 'Labeled images, vertebral numbering and hide-and-reveal self-tests.' : 'Case, gender, declension and the plural rules they produce.'}</p>
        </div>
        <div class="sign-actions"><a href="#/" class="backlink">${iconArrowRight}Home</a></div>
      </header>
      <div class="panel panel--snug gr-controls">
        <nav class="tabs gr-tabs" role="tablist" aria-label="Grammar sections"></nav>
        <div class="gr-test">
          <label class="toggle">
            <span>Hide answers (self-test)</span>
            <input type="checkbox" id="guide-test" />
          </label>
          <span class="help" id="guide-hint" role="status" aria-live="polite">Click any hidden cell to reveal it.</span>
        </div>
      </div>
      <div class="gr-body"></div>
    </div>
  `;


  const tabs = root.querySelector<HTMLElement>('.gr-tabs')!;
  const bodyEl = root.querySelector<HTMLElement>('.gr-body')!;
  const testBox = root.querySelector<HTMLInputElement>('#guide-test')!;
  const hint = root.querySelector<HTMLElement>('#guide-hint')!;

  function tableHtml(table: GrammarTable): string {
    const hideCol = testing ? table.testColumn : undefined;
    return `
      <section class="panel gr-table-block">
        <h3>${escapeHtml(table.title)}</h3>
        ${table.blurb ? `<p class="gr-blurb">${escapeHtml(table.blurb)}</p>` : ''}
        <div class="table-scroll">
          <table class="grid-table">
            <thead>
              <tr>${table.columns
                .map(
                  (c, i) =>
                    `<th${i === hideCol ? ' class="gr-hidden-col"' : ''}>${escapeHtml(c)}</th>`,
                )
                .join('')}</tr>
            </thead>
            <tbody>
              ${table.rows
                .map(
                  (row) =>
                    `<tr>${row
                      .map((cell, i) =>
                        i === hideCol
                          ? `<td><button type="button" class="gr-reveal" aria-label="Reveal this answer">${escapeHtml(cell)}</button></td>`
                          : `<td>${escapeHtml(cell)}</td>`,
                      )
                      .join('')}</tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
        ${table.footnote ? `<p class="gr-footnote">${escapeHtml(table.footnote)}</p>` : ''}
      </section>
    `;
  }

  function render(): void {
    tabs.innerHTML = GRAMMAR.map(
      (s) =>
        `<button type="button" role="tab" data-id="${s.id}" aria-selected="${s.id === activeId}">${escapeHtml(s.title)}</button>`,
    ).join('');

    const section = GRAMMAR.find((s) => s.id === activeId)!;
    const heading = root.querySelector<HTMLElement>('h1');
    const subtitle = root.querySelector<HTMLElement>('.gr-subtitle');
    if (heading) heading.textContent = section.id === 'spine-sacrum' ? 'Spine & sacrum levels' : 'Latin & Greek grammar';
    if (subtitle) subtitle.textContent = section.id === 'spine-sacrum'
      ? 'Labeled images, vertebral numbering and hide-and-reveal self-tests.'
      : 'Case, gender, declension and the plural rules they produce.';
    const testable = section.tables.some((t) => t.testColumn !== undefined);
    testBox.disabled = !testable;
    hint.textContent = testable
      ? testing
        ? 'Click any hidden cell to reveal it.'
        : 'Turn on self-test to hide the answer column.'
      : 'This section is reference-only.';

    const figures = `${(section.figures ?? []).map((figure) => `
        <figure class="panel gr-figure">
          <a href="${escapeHtml(figure.src)}" target="_blank" rel="noopener" aria-label="Open full-size image: ${escapeHtml(figure.alt)}">
            <img src="${escapeHtml(figure.src)}" alt="${escapeHtml(figure.alt)}" loading="lazy" decoding="async" style="max-height: 720px; object-fit: contain" />
          </a>
          <figcaption>${escapeHtml(figure.caption)} <a href="${escapeHtml(figure.src)}" target="_blank" rel="noopener">Open full-size image</a></figcaption>
        </figure>
      `).join('')}
      ${section.sacrumDiagram ? sacrumDiagramHtml() : ''}`;
    const hasFigure = !!(section.figures?.length || section.sacrumDiagram);
    bodyEl.innerHTML = `
      <div class="panel panel--sign gr-summary"><p class="sign-where">In short</p><div class="gr-prose"><p>${escapeHtml(section.summary)}</p></div></div>
      <div class="gr-cols${hasFigure ? ' has-figure' : ''}">
        ${hasFigure ? `<aside class="gr-side" aria-label="Figures">${figures}</aside>` : ''}
        <div class="gr-tables">${section.tables.map(tableHtml).join('')}</div>
      </div>
    `;
  }

  tabs.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    if (!btn) return;
    activeId = btn.dataset.id!;
    if (!only) localStorage.setItem(TAB_KEY, activeId);
    render();
  });

  testBox.addEventListener('change', () => {
    testing = testBox.checked;
    render();
  });

  bodyEl.addEventListener('click', (e) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('.gr-reveal');
    if (cell) { cell.classList.add('is-revealed'); cell.removeAttribute('aria-label'); }
  });

  render();
}

/** Schematic of levels in one fused bone; separators are fusion lines. */
function sacrumDiagramHtml(): string {
  return `
    <figure class="panel gr-figure gr-diagram">
      <svg viewBox="0 0 420 370" role="img" aria-labelledby="sacrum-title sacrum-description" style="width: 100%; max-width: 420px; height: auto">
        <title id="sacrum-title">Sacrum: S1–S5, top to bottom</title>
        <desc id="sacrum-description">Simplified anterior sacrum. L5 lies above the broad sacral base at S1, followed downward by S2, S3, S4 and S5 at the narrow apex, then the coccyx. Lines within the sacrum represent fusion, not separate disc spaces.</desc>
        <rect x="155" y="8" width="110" height="40" rx="8" fill="#e8f1f4" stroke="#354859" stroke-width="2" />
        <text x="210" y="34" text-anchor="middle" font-size="20" fill="#172838">L5</text>
        <text x="290" y="63" font-size="15" fill="#172838">L5/S1</text>
        <path d="M150 66 L270 66 Q310 92 282 155 L235 287 Q210 310 185 287 L138 155 Q110 92 150 66 Z" fill="#f5e3c8" stroke="#354859" stroke-width="3" />
        <g stroke="#7b684f" stroke-width="2" stroke-dasharray="4 4">
          <path d="M139 113 H281" /><path d="M150 161 H270" /><path d="M167 209 H253" /><path d="M184 257 H236" />
        </g>
        <g text-anchor="middle" font-size="21" fill="#172838">
          <text x="210" y="99">S1</text><text x="210" y="147">S2</text><text x="210" y="195">S3</text><text x="210" y="243">S4</text><text x="210" y="285">S5</text>
        </g>
        <path d="M201 314 Q210 335 219 314 L215 343 Q210 355 205 343 Z" fill="#f5e3c8" stroke="#354859" stroke-width="2" />
        <text x="250" y="343" font-size="16" fill="#172838">Coccyx</text>
        <text x="18" y="91" font-size="15" fill="#172838">Broad base</text><text x="18" y="287" font-size="15" fill="#172838">Narrow apex</text>
      </svg>
      <figcaption>Sacral levels, simplified anterior view. S1–S5 are levels of one fused adult bone; dashed lines indicate fusion, not lumbar-type discs. Schematic, not to scale.</figcaption>
    </figure>
  `;
}
