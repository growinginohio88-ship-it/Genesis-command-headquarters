# Harvest Ready — Android Camera & WebView Shell Requirements

**App:** `com.genesisentertainment.harvestready` · **minSdk:** 24 · **Web app:** local `assets/index.html`
**Purpose:** exactly what the native Android shell must do so the web app's in-app camera
(`getUserMedia`, rear camera, torch/zoom where supported), gallery picker, and native-capture
fallback work on a real phone. The web app cannot do any of this alone inside a WebView —
every item below is a shell responsibility unless marked *(web)*.

> ⚠️ **Version-dependent items are flagged.** WebView is updated independently of the OS
> (via Play), so behaviour varies by installed WebView/Chrome version, OEM camera stack, and
> Android release. Anything marked *verify on device* must be confirmed on physical hardware,
> not an emulator. Emulator cameras do not reproduce torch, zoom, focus, or colour behaviour.

---

## 1. Architecture decision: serve assets over a virtual HTTPS origin

`getUserMedia` requires a **secure context** and a meaningful origin for the permission
request. Loading `file:///android_asset/index.html`:

- gives the page an opaque/`file://` origin — `onPermissionRequest` origin checks become
  meaningless, and camera access from `file://` in WebView is unreliable across versions
  *(verify on device — do not ship relying on it)*;
- historically tempted shells to enable `allowFileAccessFromFileURLs` /
  `allowUniversalAccessFromFileURLs`, which are deprecated and dangerous. **Do not enable them.**

**Required approach:** serve the bundled assets through `WebViewAssetLoader`
(`androidx.webkit:webkit`, check for the current stable version at build time), which
intercepts requests locally and presents them as
`https://appassets.androidplatform.net/assets/…`. No network traffic occurs; the domain is
virtual and reserved for this purpose.

```kotlin
// build.gradle (app): implementation("androidx.webkit:webkit:<current-stable>")

private val assetLoader = WebViewAssetLoader.Builder()
    .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
    .build()

webView.webViewClient = object : WebViewClient() {
    override fun shouldInterceptRequest(
        view: WebView, request: WebResourceRequest
    ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)
}

// then:
webView.loadUrl("https://appassets.androidplatform.net/assets/index.html")
```

Consequences the shell owner must accept/handle:

1. **Origin change = storage change.** `localStorage` (age confirmation, journal, draft) is
   scoped to the origin. Moving from `file://` to `appassets.androidplatform.net` means
   existing installs will *not* see their old journal/age flag. Either ship a one-time
   migration (read old values via a temporary `file://` load + JS bridge, write into the new
   origin) or accept a clean start and say so in release notes. Do not discover this in reviews.
2. **Relative paths keep working** (`fonts/…`, `samples/…`) as long as they resolve under
   `/assets/`. Absolute paths outside `/assets/` will 404 through the handler.
3. **No `INTERNET` permission should be needed** for the virtual domain, since requests are
   intercepted before the network stack. *Verify on device* with the permission absent; if a
   specific WebView version refuses the load, add `INTERNET`, disclose it in the privacy
   policy, and confirm with a proxy/airplane-mode test that the app still makes zero requests.
   Prefer shipping without it — "no network permission" is a real privacy selling point for
   this app.
4. **Mixed content:** leave `mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW`
   (the default). Nothing in the app should load remote content.

---

## 2. Manifest

```xml
<!-- Required: runtime permission, requested only when the user taps "Take photo" -->
<uses-permission android:name="android.permission.CAMERA" />

<!-- Camera is preferred, not mandatory: gallery-only use must still install/work.
     required="false" keeps the app installable on camera-less devices. -->
<uses-feature android:name="android.hardware.camera" android:required="false" />
<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
<uses-feature android:name="android.hardware.camera.flash" android:required="false" />

<!-- NOT needed, do not add:
     READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE — the system picker grants per-file access.
     WRITE_EXTERNAL_STORAGE — capture output goes to app-private cache via FileProvider.
     RECORD_AUDIO — video-only capture; never request it (see §4).
     INTERNET — see §1.3; add only if device testing proves it necessary. -->

<application
    android:allowBackup="false"           <!-- journal/photos stay on device; decide deliberately -->
    android:usesCleartextTraffic="false"
    ...>

    <activity
        android:name=".MainActivity"
        android:exported="true"
        android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
        ...>
        <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent-filter>
    </activity>

    <!-- For native-capture fallback output (§5) -->
    <provider
        android:name="androidx.core.content.FileProvider"
        android:authorities="${applicationId}.fileprovider"
        android:exported="false"
        android:grantUriPermissions="true">
        <meta-data
            android:name="android.support.FILE_PROVIDER_PATHS"
            android:resource="@xml/file_paths" />
    </provider>
</application>
```

```xml
<!-- res/xml/file_paths.xml — cache only; captures are temporary inputs, not user files -->
<?xml version="1.0" encoding="utf-8"?>
<paths>
    <cache-path name="captures" path="captures/" />
</paths>
```

Notes:

- `configChanges` above prevents a full activity/WebView recreation (and camera-stream loss)
  on rotation. This is a deliberate trade-off: the shell then owns correct relayout on
  rotation/foldable posture changes, and it must be tested (§8). The alternative — letting
  the activity recreate — is only acceptable because the web app persists a draft; the live
  camera preview will still die and must be re-acquired *(web)*. Pick one, test it, don't drift.
- If a native age-gate activity still exists in front of `MainActivity`, ensure the user is
  not age-gated twice (native + web). One gate, one stored flag, one source of truth.

---

## 3. WebView settings

```kotlin
webView.settings.apply {
    javaScriptEnabled = true                    // required: the whole app
    domStorageEnabled = true                    // required: localStorage (journal/draft/age)
    mediaPlaybackRequiresUserGesture = false    // preview <video> must play after async
                                                // getUserMedia resolves, outside the tap handler
    allowFileAccess = false                     // assets come via AssetLoader, not file://
    allowContentAccess = true                   // gallery/capture content:// URIs via chooser
    // Do NOT set: allowFileAccessFromFileURLs, allowUniversalAccessFromFileURLs,
    // mixedContentMode anything but NEVER_ALLOW, savePassword, databaseEnabled (unused).
}
WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)  // never true in release
```

Also:

- **User agent:** leave the default. Do not append custom tokens the web app then has to sniff.
- **Zoom controls:** leave built-in zoom off (default); the layout is responsive and pinch-zoom
  fights the camera UI. This must not block accessibility font scaling — that is handled by
  system font size + responsive CSS *(web)*, not WebView zoom.
- **Dark mode:** the web app follows `prefers-color-scheme`. For that to reflect the system
  theme in WebView, the activity theme must be a DayNight theme (or the shell must set
  `WebSettingsCompat.setAlgorithmicDarkeningAllowed` appropriately on API 33+).
  *Version-dependent:* `forceDark` is deprecated in favour of algorithmic darkening.
  Verify both themes on device; a light web UI inside a dark shell (or vice versa) is a bug.
- **Safe areas / edge-to-edge:** targeting API 35+ enforces edge-to-edge. The shell must apply
  window-inset padding (or the web CSS must use `env(safe-area-inset-*)`) so controls are not
  under the status/nav bars or display cutout. Decide which layer owns insets — not both.

---

## 4. Camera permission: `WebChromeClient.onPermissionRequest`

`getUserMedia({ video: … })` in WebView does **not** prompt by itself. It calls
`onPermissionRequest`, and the shell must (a) verify the origin, (b) ensure the Android
runtime `CAMERA` permission is held, requesting it if not, and (c) grant **only**
`RESOURCE_VIDEO_CAPTURE`. Granting without the runtime permission, or granting audio, are
both defects. A request that is never answered leaves the web promise hanging forever —
every path must call `grant()` or `deny()` exactly once.

```kotlin
private var pendingWebPermission: PermissionRequest? = null

private val cameraPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val request = pendingWebPermission
        pendingWebPermission = null
        if (request == null) return@registerForActivityResult
        if (granted) request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
        else request.deny()   // web app must catch NotAllowedError and offer gallery fallback
    }

webView.webChromeClient = object : WebChromeClient() {
    override fun onPermissionRequest(request: PermissionRequest) {
        val trustedOrigin = request.origin?.host == "appassets.androidplatform.net"
        val wantsVideo = PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources
        if (!trustedOrigin || !wantsVideo) { request.deny(); return }

        if (ContextCompat.checkSelfPermission(this@MainActivity,
                Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
        } else {
            pendingWebPermission?.deny()          // never leave a stale request unanswered
            pendingWebPermission = request
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    override fun onPermissionRequestCanceled(request: PermissionRequest) {
        if (pendingWebPermission == request) pendingWebPermission = null
    }
    // onShowFileChooser: see §5
}
```

Rules:

- **Never grant `RESOURCE_AUDIO_CAPTURE`.** The app is video-only; if the web code ever
  requests audio, that is a bug to fix in the web code, not a permission to grant.
- **Request CAMERA in context** (when the user taps "Take photo"), never at first launch.
  The age gate / start screen must be usable with no permissions granted.
- **Denial is a normal path.** After denial, the web UI must offer gallery + native-capture
  fallback and explain how to re-enable. If the user selects "don't ask again," the shell
  cannot re-prompt; the fallback UI should deep-link to app settings
  (`Settings.ACTION_APPLICATION_DETAILS_SETTINGS`) — via a JS bridge only if one exists,
  otherwise the web copy tells the user where to go. Do not loop permission requests.
- **No JS bridge is required** for camera/gallery. If one is added for settings deep-links,
  expose the minimum, annotate `@JavascriptInterface`, and remember bridge methods run on a
  background thread.

Web-side contract *(web, for reference)*: request
`{ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }`
— `ideal`, never `exact`, for facing/resolution (exact fails on front-only devices, some
tablets, and odd OEM stacks). Handle `NotAllowedError`, `NotFoundError`, `NotReadableError`
(camera busy — e.g. another app holds it), and `OverconstrainedError` distinctly.

---

## 5. Gallery + native-capture fallback: `onShowFileChooser`

`<input type="file" accept="image/*">` (gallery) and
`<input type="file" accept="image/*" capture="environment">` (native capture) do nothing in
WebView unless the shell implements `onShowFileChooser`. This is also the fallback when
`getUserMedia` is denied/unavailable, so it is not optional.

```kotlin
private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
private var captureOutputUri: Uri? = null

private val fileChooserLauncher =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val callback = fileChooserCallback
        fileChooserCallback = null
        if (callback == null) return@registerForActivityResult

        val uris: Array<Uri>? = when {
            result.resultCode != Activity.RESULT_OK -> null
            result.data?.data != null -> arrayOf(result.data!!.data!!)
            result.data?.clipData != null -> Array(result.data!!.clipData!!.itemCount) {
                result.data!!.clipData!!.getItemAt(it).uri
            }
            // Native camera apps often return no data; the photo is at our FileProvider URI.
            captureOutputUri != null -> arrayOf(captureOutputUri!!)
            else -> null
        }
        captureOutputUri = null
        callback.onReceiveValue(uris)   // MUST be called on every path, including cancel,
    }                                   // or the file input is dead for the rest of the session

// inside WebChromeClient:
override fun onShowFileChooser(
    webView: WebView,
    filePathCallback: ValueCallback<Array<Uri>>,
    params: FileChooserParams
): Boolean {
    fileChooserCallback?.onReceiveValue(null)   // release any stale callback first
    fileChooserCallback = filePathCallback

    val galleryIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
        type = "image/*"
        addCategory(Intent.CATEGORY_OPENABLE)
    }

    val captureIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
        val dir = File(cacheDir, "captures").apply { mkdirs() }
        val file = File(dir, "capture_${System.currentTimeMillis()}.jpg")
        captureOutputUri = FileProvider.getUriForFile(
            this@MainActivity, "${packageName}.fileprovider", file)
        putExtra(MediaStore.EXTRA_OUTPUT, captureOutputUri)
        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                 Intent.FLAG_GRANT_READ_URI_PERMISSION)
        clipData = ClipData.newRawUri("", captureOutputUri)  // needed by some OEM cameras
    }

    val chooser = Intent(Intent.ACTION_CHOOSER).apply {
        // capture="environment" on the input => camera first; plain input => gallery first.
        // Either way, offer both: users change their minds.
        if (params.isCaptureEnabled) {
            putExtra(Intent.EXTRA_INTENT, captureIntent)
            putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(galleryIntent))
        } else {
            putExtra(Intent.EXTRA_INTENT, galleryIntent)
            putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(captureIntent))
        }
    }
    return try {
        fileChooserLauncher.launch(chooser); true
    } catch (e: ActivityNotFoundException) {
        fileChooserCallback = null
        filePathCallback.onReceiveValue(null)
        false
    }
}
```

Notes:

- **Always call `onReceiveValue` exactly once**, including cancel, error, and
  activity-recreation paths. A missed call silently bricks that `<input>` until reload —
  the single most common WebView file-chooser bug.
- **Process death during capture:** if Android kills the app while the camera app is in the
  foreground (common on low-RAM devices), `fileChooserCallback` and `captureOutputUri` are
  lost and the returned photo cannot be delivered to the page. Mitigations: persist
  `captureOutputUri` in `onSaveInstanceState`/a file, and on relaunch let the web draft
  restore the step so the user can re-pick from gallery (the capture file still exists in
  cache). *Verify on a low-RAM device* with "Don't keep activities" enabled.
- **Photo Picker:** on Android 13+ (and via Play services backport on many older devices)
  `ACTION_GET_CONTENT`/`ACTION_PICK` may route to the system Photo Picker, which needs no
  media permission. *Version-dependent:* exact behaviour varies; the contract that matters
  is "no `READ_MEDIA_IMAGES` permission, per-file grant only."
- **Large images:** gallery/capture files can be 10–50 MP. The web app must downscale via
  canvas before analysis/storage *(web)*; the shell must not try to pass bitmaps through a
  JS bridge. Memory-test with a full-resolution capture on a low-RAM device.
- **EXIF orientation:** native captures are usually stored rotated with an EXIF flag.
  Browsers generally honour EXIF orientation for `<img>`/canvas in recent versions
  *(version-dependent — verify)*. Test portrait + landscape captures end-to-end; a sideways
  preview or analysis crop is a shell/web contract bug, not user error.
- Clean up `cacheDir/captures/` periodically (e.g. on launch, delete files older than a day).
  Captures are inputs the user may not want retained.

---

## 6. Torch & zoom — capability caveats

Torch/zoom are **best-effort enhancements, never requirements**:

- *(Web)* Probe, don't assume:
  `track.getCapabilities?.()` may return `undefined`, or omit `torch`/`zoom`, even on
  hardware that has a flash — WebView exposure of these capabilities is inconsistent across
  versions and OEMs *(version-dependent)*. Hide/disable the torch and zoom controls when
  unsupported; never show a dead button.
- *(Web)* Apply via `track.applyConstraints({ advanced: [{ torch: true }] })` /
  `{ advanced: [{ zoom: value }] }`, clamped to the capability `min/max/step`, and catch
  rejection — a rejected constraint must not kill the stream.
- The shell **cannot** light the torch natively while WebView holds the camera: opening
  Camera2 to toggle the flash while another client owns the device will fail or disrupt the
  stream. Torch is web-track-only, or it doesn't happen.
- Zoom in WebView is typically digital crop, not optical/lens switching. Do not promise
  macro quality from zoom; the guidance copy ("get close, fill the frame, white light")
  does the real work.
- Torch changes colour temperature and can blow out trichome heads at close range. Default
  torch **off**; it is a user toggle, not an automatic "improvement."

---

## 7. Lifecycle, process death & state

- **Stop tracks when leaving the camera step** *(web)*: `track.stop()` on step exit,
  result, and `pagehide`/`visibilitychange` hidden. A live stream holds the camera
  (blocking native-capture fallback), drains battery, and keeps the privacy indicator on —
  users notice, and they should.
- **Backgrounding:** when the app is backgrounded mid-preview, Android may revoke camera
  access; on return the track may be `ended`/muted. *(Web)* detect `track.onended` and
  offer one-tap re-acquire instead of showing a frozen frame.
- **Activity lifecycle:** call `webView.onPause()/onResume()` with the activity; destroy the
  WebView properly in `onDestroy` (remove from parent first). Do **not** call
  `pauseTimers()` casually — it pauses JS for *all* WebViews in the process.
- **State ownership:** the web app persists draft/journal/age in `localStorage`
  (hence `domStorageEnabled`). The shell must not clear WebView storage on launch/update,
  and must understand that "Clear storage" in system settings wipes the journal — there is
  no cloud copy. `WebView.saveState/restoreState` does not reliably restore JS state and is
  not a substitute for the web draft.
- **Back button:** system Back should walk the web flow (photo step → previous step → start)
  before exiting. Implement via `OnBackPressedCallback` delegating to web history/app state;
  exiting mid-check from a photo step with no warning is a usability bug. *(Predictive-back
  behaviour is version-dependent on API 33+/34+ — verify.)*
- **Rotation:** see §2 `configChanges` decision. Whichever is chosen, the preview aspect,
  captured-image orientation, and draft must survive rotation on both camera and gallery paths.

---

## 8. Target SDK & release gates

- The previous bundle targeted **API 34**; Play has since raised the required target API for
  new apps/updates (API 35, then 36 in subsequent cycles). **Confirm the currently required
  targetSdk in Play Console at upload time** and build against it — do not hardcode a number
  from this document. Raising targetSdk is not a version bump: re-test edge-to-edge insets,
  predictive back, photo-picker behaviour, and permission flows at the new target.
- `compileSdk` ≥ `targetSdk`; minSdk stays 24 unless a feature genuinely requires raising it
  (raising minSdk drops older grow-room phones — a product decision, not a build convenience).
- Cannabis-related listing, age rating (21+ gate alignment), and regional availability must
  be reviewed against current Play policy at submission; the in-app age gate does not by
  itself satisfy store requirements.
- Privacy policy must state, accurately: photos analysed on-device, journal stored locally,
  no account, no network traffic (or disclose `INTERNET` if §1.3 forced it), clipboard/share
  behaviour, and what "clear journal"/uninstall deletes.
- Rebuild and sign with the original release keystore; record the final artifact hash.
  Web-asset changes are **not** in an APK until it is rebuilt — never test a stale APK and
  report on the new web code.

---

## 9. Physical-device test checklist

Run on at least: one recent Pixel, one Samsung (One UI camera/chooser behaviour differs),
and one low-RAM/older device near minSdk. Record device, Android version, and WebView
version for every run.

**Camera (in-app, `getUserMedia`)**
- [ ] First tap "Take photo" → runtime CAMERA prompt in context; grant → rear preview live.
- [ ] Preview is rear camera, correct orientation in portrait and landscape, not stretched.
- [ ] Capture → preview/read appears; retake works; leaving the step turns the camera
      privacy indicator off.
- [ ] Torch toggle appears only if supported, works, defaults off; zoom slider only if
      supported, clamped, stream survives adjustment. Unsupported device: no dead controls.
- [ ] Camera busy (another app holding it) → clear error + fallback offered, no hang/crash.

**Permission denial**
- [ ] Deny once → explanation + gallery/native fallback; asking again is possible.
- [ ] Deny with "don't ask again" → fallback + settings guidance; no permission-request loop.
- [ ] Revoke CAMERA in system settings mid-flow → next capture re-requests or falls back cleanly.

**Gallery & native capture**
- [ ] Gallery pick (recent + old, portrait + landscape, HEIC if device produces it) →
      correct orientation, read produced, no media permission requested.
- [ ] Native capture fallback returns the full-resolution photo (not a thumbnail), correct
      orientation, on Pixel and Samsung camera apps.
- [ ] Cancel gallery, cancel camera, cancel chooser → back on the same step, input still
      works on retry (callback released).
- [ ] Sample photos and reference images load with the app in airplane mode.

**Lifecycle & state**
- [ ] Rotate on every screen, including live preview and result; no lost photo/answers.
- [ ] Background mid-preview (home, call, lock/unlock) → return shows live preview or
      one-tap re-acquire, never a frozen frame presented as live.
- [ ] "Don't keep activities" + native capture → draft restores the step on relaunch.
- [ ] Force-close/relaunch: age confirmation persists, journal entries + thumbnails intact,
      in-progress draft offered for resume.
- [ ] System Back walks the flow backwards; only exits from the start screen.
- [ ] Storage-full / journal-cap behaviour: save failure is reported, not silently "Saved."

**Environment**
- [ ] Airplane mode, fresh install: full check completable offline (fonts, samples, scoring).
- [ ] Dark and light system themes; large system font size; display cutout device —
      no clipped controls, no light-in-dark mismatch.
- [ ] Grow-light reality check: photos under warm LED/HPS and white light; confirm the
      white-light guidance is shown and reads degrade gracefully, not confidently wrong.
- [ ] Low-RAM device: full-resolution capture + analysis without OOM/jank; repeated
      retakes (×10) without memory growth or camera lock-up.

---

## 10. Summary of shell responsibilities

| Concern | Shell must provide |
|---|---|
| Secure origin | `WebViewAssetLoader` → `https://appassets.androidplatform.net/assets/` |
| Permissions | `CAMERA` only, runtime, in-context; no media/storage/audio permissions |
| WebView settings | JS + DOM storage on; file access off; media gesture off; no universal file access |
| `getUserMedia` | `onPermissionRequest`: origin check + runtime permission + grant video only, always answer |
| Gallery/capture | `onShowFileChooser` + `FileProvider`; always call `onReceiveValue` once |
| Torch/zoom | Nothing natively — web capability-probed, hidden when unsupported |
| Lifecycle | Inset handling, back delegation, rotation decision, no storage clearing |
| Release | Current Play targetSdk (confirm at upload), device checklist above, signed rebuild |
