// Optional local touch feedback; honors the platform's haptic settings.
let last = -Infinity;
export function haptic(tier='click') {
  const now=performance.now(); if(now-last<95||document.hidden) return; last=now;
  const heavy=['turn','war','triumph'].includes(tier);
  try { const native=globalThis.Capacitor?.Plugins?.HoeExport; if(native?.haptic) {native.haptic({heavy}).catch(()=>{});return;} navigator.vibrate?.(heavy?25:9); } catch {}
}
