/** Screen orientation (1.0.1). The player's Portrait / Landscape / Auto choice.
 *
 *  In the Android app the choice is applied by the Capacitor Screen Orientation plugin, which turns the device
 *  screen itself; the layout then follows the real shape of the screen through the CSS orientation media queries.
 *  A browser cannot turn the screen (screen.orientation.lock only works in full screen), so there the layout is
 *  forced with the html.force-portrait / html.force-landscape classes instead, as before.
 *
 *  Earlier builds always forced the layout classes, so on a phone held upright, "Landscape" squeezed the landscape
 *  layout into a portrait screen. */

const nativePlugin = () => {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  const p = cap?.Plugins?.ScreenOrientation;
  // the plugin's JS glue needs Capacitor's bridge (native-bridge.js); without it the call would throw
  return p && typeof p.lock === 'function' && typeof cap.nativePromise === 'function' ? p : null;
};

function forceLayout(orient) {
  const html = document.documentElement;
  html.classList.toggle('force-portrait', orient === 'portrait');
  html.classList.toggle('force-landscape', orient === 'landscape');
}

const relayout = () => { try { window.dispatchEvent(new Event('resize')); } catch { /* no window */ } };

/** Apply 'auto' | 'portrait' | 'landscape'. Never throws. */
export function applyOrientationPref(orient = 'auto') {
  if (typeof document === 'undefined') return;
  if (!['auto', 'portrait', 'landscape'].includes(orient)) orient = 'auto';
  const plugin = nativePlugin();
  if (plugin) {
    forceLayout('auto'); // the screen itself turns; let the media queries follow it
    let call;
    try { call = orient === 'auto' ? plugin.unlock() : plugin.lock({ orientation: orient }); }
    catch (err) { call = Promise.reject(err); }
    Promise.resolve(call).then(relayout, err => {
      console.warn('Screen orientation lock failed; forcing the layout instead', err);
      forceLayout(orient); relayout();
    });
    relayout();
    return;
  }
  forceLayout(orient);
  try {
    if (orient !== 'auto' && screen.orientation?.lock) screen.orientation.lock(orient).catch(() => { /* only in full screen */ });
    else if (orient === 'auto' && screen.orientation?.unlock) screen.orientation.unlock();
  } catch { /* not supported */ }
  relayout();
}
