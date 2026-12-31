export function applyOrientation(mode) {
  document.documentElement.classList.toggle('force-portrait', mode === 'portrait');
  document.documentElement.classList.toggle('force-landscape', mode === 'landscape');
  const nativeOrientation = window.Capacitor?.Plugins?.HoeExport?.setOrientation;
  if (nativeOrientation) { window.Capacitor.Plugins.HoeExport.setOrientation({mode:mode}).catch(console.warn); window.dispatchEvent(new Event('resize')); return; }
  const lock = screen.orientation?.lock;
  if (lock && mode !== 'auto') screen.orientation.lock(mode).catch(() => { /* browsers allow locking only in full screen or an installed app */ });
  else if (screen.orientation?.unlock && mode === 'auto') { try { screen.orientation.unlock(); } catch { } }
  window.dispatchEvent(new Event('resize'));
}
