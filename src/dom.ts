const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]!);
}

/** LaTeX Greek-letter macros an AI tutor tends to emit inline (e.g. "$\kappa$") when talking
 *  about etymology — rendered as the literal Unicode letter instead of raw TeX source. */
const LATEX_GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  omicron: 'ο', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ',
  Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
};

/**
 * Renders AI-generated text as safe HTML: escapes everything first (so the model's own
 * output can never inject markup), then layers in a minimal markdown subset (bold, italic,
 * inline code, line breaks) plus LaTeX Greek-letter macros so responses that lean on `**bold**`
 * or `$\kappa$` display as intended instead of showing the raw markup literally.
 */
export function renderAiText(value: string): string {
  let html = escapeHtml(value);

  html = html.replace(/\\?\$\\([a-zA-Z]+)\$/g, (match, name: string) => LATEX_GREEK[name] ?? match);
  html = html.replace(/\\([a-zA-Z]+)/g, (match, name: string) => LATEX_GREEK[name] ?? match);
  html = html.replace(/\$([^$]+)\$/g, '$1');

  html = html.replace(/```([\s\S]+?)```/g, (_m, code: string) => `<pre><code>${code}</code></pre>`);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  html = html.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
  html = html.replace(/(?<!_)_([^_\n]+)_(?!_)/g, '<em>$1</em>');
  html = html.replace(/\n/g, '<br>');

  return html;
}
