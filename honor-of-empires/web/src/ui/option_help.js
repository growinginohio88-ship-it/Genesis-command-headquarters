/** The one look for every question mark: a short line on what it is, a few steps, and one thing worth knowing. */
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const sentence = value => { const t = String(value).trim(); return /[.!?…:]$/.test(t) ? t : t + '.'; };

/** guide: { what, steps, helps, tip } as plain text; more: extra HTML for the page (already escaped). */
export function helpHtml({ what = '', steps = [], helps = [], tip = '' } = {}, more = '') {
  const lines = [what].flat().filter(Boolean);
  return `<div class="help-body">${lines.map((t, i) => `<p class="${i ? '' : 'help-what'}">${escape(sentence(t))}</p>`).join('')}${steps.length ? `<h4>How to use it</h4><ol>${steps.map(t => `<li>${escape(t)}</li>`).join('')}</ol>` : ''}${helps.length ? `<h4>What helps</h4><ul>${helps.map(t => `<li>${escape(t)}</li>`).join('')}</ul>` : ''}${tip ? `<p class="help-tip"><b>Good to know</b>${escape(tip)}</p>` : ''}${more}</div>`;
}

/** A question mark beside one system. Details are plain lines; the last one may be { steps, helps, tip }. */
export function optionHelp(label, ...details) {
  const guide = { what: details.filter(d => d && typeof d === 'string'), ...details.find(d => d && typeof d === 'object') };
  return `<button type="button" class="option-help" aria-label="Help: ${escape(label)}" data-option-label="${escape(label)}" data-option-details="${escape(JSON.stringify(guide))}"><span aria-hidden="true">?</span></button>`;
}

export function readGuide(text) { try { const g = JSON.parse(text); return g && typeof g === 'object' ? g : { what: String(text) }; } catch { return { what: text }; } }
