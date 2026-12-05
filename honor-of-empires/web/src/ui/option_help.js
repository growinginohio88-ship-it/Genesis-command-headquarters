const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function optionHelp(label, ...details) {
  return `<button type="button" class="option-help" aria-label="About ${escape(label)}" data-option-label="${escape(label)}" data-option-details="${escape(details.filter(Boolean).join(' '))}"><span aria-hidden="true">?</span></button>`;
}
