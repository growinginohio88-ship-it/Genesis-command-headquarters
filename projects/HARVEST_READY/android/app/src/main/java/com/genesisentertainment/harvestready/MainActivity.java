package com.genesisentertainment.harvestready;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Harvest Ready — offline WebView shell.
 *
 * The web app is served from a synthetic secure origin
 * (https://appassets.androidplatform.net/assets/) intercepted locally,
 * which is what makes getUserMedia (in-app camera) available.
 * No INTERNET permission is declared; nothing leaves the device.
 * Photos from the phone's camera app are written to app-private cache
 * (CaptureProvider), never to the public Gallery.
 */
public class MainActivity extends Activity {

    private static final String ORIGIN_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + ORIGIN_HOST + "/assets/index.html";
    private static final int REQ_CAMERA_PERMISSION = 1001;
    private static final int REQ_FILE_CHOOSER = 1002;
    private static final int REQ_CAMERA_FOR_CAPTURE = 1003;
    private static final int BG_COLOR = 0xFFF8F6EF;

    private WebView webView;
    private PermissionRequest pendingPermissionRequest;
    private ValueCallback<Uri[]> filePathCallback;
    private File captureFile;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState == null) {
            // Fresh start: earlier camera captures were already read by the web app.
            CaptureProvider.clearCaptures(this);
        }

        // Keep the approved light theme even when Android is in dark mode.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
            getWindow().setNavigationBarColor(android.graphics.Color.TRANSPARENT);
            android.view.WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        }
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG_COLOR);
        webView = new WebView(this);
        webView.setBackgroundColor(BG_COLOR);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) applySystemBarInsets(root);

        WebSettings settings = webView.getSettings();
        if (Build.VERSION.SDK_INT >= 29) settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        if (Build.VERSION.SDK_INT >= 33) settings.setAlgorithmicDarkeningAllowed(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (ORIGIN_HOST.equals(url.getHost())) {
                    String path = url.getPath();
                    if (path != null && path.startsWith("/assets/")) {
                        return serveAsset(path.substring("/assets/".length()));
                    }
                }
                // Fully offline: block anything that is not our local origin.
                return new WebResourceResponse("text/plain", "utf-8", null);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> handlePermissionRequest(request));
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                if (params.isCaptureEnabled()) {
                    // CAMERA is declared, so ACTION_IMAGE_CAPTURE needs it granted first.
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        launchCameraApp();
                    } else {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_FOR_CAPTURE);
                    }
                } else {
                    launchGallery();
                }
                return true;
            }
        });

        // Back: Android 13+ (and required at target 36) uses OnBackInvokedCallback.
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    /** Android 15+ draws edge-to-edge; keep the web app clear of status/nav bars, cutouts and keyboard. */
    private void applySystemBarInsets(FrameLayout root) {
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        root.requestApplyInsets();
    }

    private WebResourceResponse serveAsset(String assetPath) {
        try {
            InputStream stream = getAssets().open(assetPath);
            String extension = MimeTypeMap.getFileExtensionFromUrl(assetPath);
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
            if (mime == null) {
                if (assetPath.endsWith(".js")) mime = "text/javascript";
                else if (assetPath.endsWith(".css")) mime = "text/css";
                else if (assetPath.endsWith(".webp")) mime = "image/webp";
                else if (assetPath.endsWith(".woff2")) mime = "font/woff2";
                else if (assetPath.endsWith(".svg")) mime = "image/svg+xml";
                else mime = "application/octet-stream";
            }
            return new WebResourceResponse(mime, "utf-8", stream);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", null);
        }
    }

    private void handlePermissionRequest(PermissionRequest request) {
        String origin = request.getOrigin() != null ? request.getOrigin().getHost() : null;
        List<String> wanted = new ArrayList<>();
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                wanted.add(resource);
            }
        }
        if (!ORIGIN_HOST.equals(origin) || wanted.isEmpty()) {
            request.deny();
            return;
        }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            request.grant(wanted.toArray(new String[0]));
        } else {
            if (pendingPermissionRequest != null) {
                pendingPermissionRequest.deny();
            }
            pendingPermissionRequest = request;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERMISSION);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (requestCode == REQ_CAMERA_PERMISSION && pendingPermissionRequest != null) {
            if (granted) {
                pendingPermissionRequest.grant(
                        new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                pendingPermissionRequest.deny();
            }
            pendingPermissionRequest = null;
        } else if (requestCode == REQ_CAMERA_FOR_CAPTURE) {
            // Camera refused: offer the gallery instead of leaving the picker hanging.
            if (granted) launchCameraApp();
            else launchGallery();
        }
    }

    private void launchGallery() {
        Intent gallery = new Intent(Intent.ACTION_GET_CONTENT);
        gallery.addCategory(Intent.CATEGORY_OPENABLE);
        gallery.setType("image/*");
        startForFile(Intent.createChooser(gallery, "Choose a photo"));
    }

    private void launchCameraApp() {
        captureFile = CaptureProvider.newCaptureFile(this);
        Uri uri = CaptureProvider.uriFor(captureFile);
        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        camera.putExtra(MediaStore.EXTRA_OUTPUT, uri);
        camera.setClipData(ClipData.newRawUri("photo", uri));
        camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(camera, REQ_FILE_CHOOSER);
        } catch (Exception e) {
            // No camera app (or it refused): fall back to the gallery.
            deleteCaptureFile();
            launchGallery();
        }
    }

    private void startForFile(Intent intent) {
        try {
            startActivityForResult(intent, REQ_FILE_CHOOSER);
        } catch (Exception e) {
            deliverFile(null);
        }
    }

    private void deliverFile(Uri[] results) {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    private void deleteCaptureFile() {
        if (captureFile != null) {
            //noinspection ResultOfMethodCallIgnored
            captureFile.delete();
            captureFile = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILE_CHOOSER) {
            return;
        }
        Uri[] results = null;
        if (resultCode == RESULT_OK) {
            if (captureFile != null && captureFile.length() > 0) {
                results = new Uri[]{CaptureProvider.uriFor(captureFile)};
                captureFile = null; // cleared on next launch; the web app reads it now
            } else if (data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
        }
        if (results == null) {
            deleteCaptureFile();
        }
        deliverFile(results);
    }

    /** Ask the web app to go back one screen; leave the app only from Home or the age screen. */
    private void handleBack() {
        webView.evaluateJavascript(
                "(function(){return window.hrBack?window.hrBack():'exit'})()",
                value -> {
                    if (value == null || value.contains("exit")) {
                        finish();
                    }
                });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // Only reached on Android 12 and older; 13+ uses the OnBackInvokedCallback above.
        handleBack();
    }

    @Override
    protected void onPause() {
        super.onPause();
        webView.onPause(); // web app sees "hidden" and releases the camera
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
