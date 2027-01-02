/** Small, inline symbols for the existing faith cards; not a new art pack. */
const christian=new Set(['REL_ABRAHAMIC_CHR','REL_CATHOLIC','REL_ORTHODOX','REL_PROTESTANT']);
const islam=new Set(['REL_ABRAHAMIC_ISL','REL_SUNNI','REL_SHIA']);
export function faithBadge(faith) {
 const id=faith?.id; let mark='';
 if(christian.has(id))mark='<path d="M21 5h6v13h13v6H27v19h-6V24H8v-6h13z"/>';
 else if(islam.has(id))mark='<path d="M32 7a18 18 0 1 0 0 34A19 19 0 0 1 32 7z"/><path d="m35 12 2 6 6 0-5 4 2 6-5-4-5 4 2-6-5-4h6z"/>';
 else if(id==='REL_JUDAISM')mark='<path fill="none" stroke="currentColor" stroke-width="2.5" d="m24 6 17 30H7zM24 42 7 12h34z"/>';
 else if(id==='REL_BUDDHISM')mark='<g fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="4"/><path d="M24 8v32M8 24h32M13 13l22 22M35 13 13 35"/></g>';
 else mark='<g fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="24" cy="24" r="9"/><path d="M24 5v9m0 20v9M5 24h9m20 0h9M11 11l6 6m14 14 6 6M37 11l-6 6M17 31l-6 6"/></g>';
 return `<svg class="u03-faith-mark" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${mark}</svg>`;
}
