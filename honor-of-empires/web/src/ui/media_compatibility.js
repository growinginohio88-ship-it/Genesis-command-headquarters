/* Runtime-only media compatibility: no network, version sniffing or save changes. */
(function () {
  'use strict';
  // The Android compactor replaces this marker only if it actually packages AVIF.
  var probe = null; // HOE_AVIF_PROBE
  if (!probe) return;
  var image = new Image();
  function warn() {
    if (document.getElementById('hoe-media-compatibility')) return;
    var notice = document.createElement('aside');
    notice.id = 'hoe-media-compatibility';
    notice.setAttribute('role', 'alert');
    notice.style.cssText = 'position:fixed;bottom:12px;left:12px;right:12px;margin:auto;max-width:480px;z-index:2147483647;padding:14px;background:#101b32;color:#f6e3a1;border:1px solid #c9a227;border-radius:8px;box-shadow:0 4px 20px #0009;font:15px/1.4 system-ui,sans-serif';
    var heading = document.createElement('strong');
    heading.textContent = 'Artwork compatibility';
    var message = document.createElement('p');
    message.textContent = 'Some artwork may not display. Update Android System WebView (or Chrome if your device uses it) in Google Play, then reopen Honor of Empires. Your saves are not affected.';
    message.style.cssText = 'margin:8px 0';
    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Continue anyway';
    close.style.cssText = 'min-height:44px;padding:8px 14px;background:#202f4c;color:#f6e3a1;border:1px solid #c9a227;border-radius:4px;font:inherit';
    close.onclick = function () { notice.parentNode.removeChild(notice); };
    notice.appendChild(heading);
    notice.appendChild(message);
    notice.appendChild(close);
    document.body.appendChild(notice);
  }
  image.onload = function () {
    if (!image.naturalWidth || !image.naturalHeight) warn();
  };
  image.onerror = warn;
  image.src = probe;
}());
