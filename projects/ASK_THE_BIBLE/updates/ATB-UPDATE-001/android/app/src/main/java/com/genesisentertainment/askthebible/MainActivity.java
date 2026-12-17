package com.genesisentertainment.askthebible;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.RenderProcessGoneDetail;
import android.util.Log;
import android.widget.Button;
import android.widget.LinearLayout;
import com.google.android.gms.ads.*;
import com.google.ads.mediation.admob.AdMobAdapter;
import com.google.android.ump.*;

public final class MainActivity extends ComponentActivity {
    private static final String TAG = "AskTheBible";
    private static final int PAPER = 0xfff7f4ec;
    private static final int FILE_REQUEST = 321;
    private static final String ENTRY = "file:///android_asset/index.html";
    private WebView web;
    private LinearLayout root, adSlot;
    private Button privacy;
    private AdView banner;
    private ConsentInformation consent;
    private boolean initializing, initialized, destroyed, resumed;
    private int retries, rendererRestarts;
    private boolean adsStarted, adsSuppressed;
    private final Runnable startAds = () -> { if (resumed && !destroyed && !adsSuppressed) beginConsent(); };
    private final Handler handler = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> fileResult;
    private final Runnable retry = () -> {
        if (resumed && banner != null && consent != null && consent.canRequestAds()) requestBanner();
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().setStatusBarColor(PAPER);
        getWindow().setNavigationBarColor(PAPER);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PAPER);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                root.setPadding(safe.left, safe.top, safe.right, Math.max(safe.bottom, ime.bottom));
                return WindowInsets.CONSUMED;
            });
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
        configureWeb();
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        privacy = new Button(this);
        privacy.setText("Privacy options");
        privacy.setAllCaps(false);
        privacy.setVisibility(View.GONE);
        privacy.setOnClickListener(v -> {
            if (banner != null) banner.pause();
            UserMessagingPlatform.showPrivacyOptionsForm(this, error -> {
                if (destroyed) return;
                if (banner != null) { adSlot.removeAllViews(); banner.destroy(); banner = null; }
                adSlot.setVisibility(View.GONE);
                retries = 0; updatePrivacy(); maybeStartAds();
            });
        });
        root.addView(privacy,new LinearLayout.LayoutParams(-1,-2));
        adSlot = new LinearLayout(this);
        adSlot.setGravity(Gravity.CENTER);
        adSlot.setVisibility(View.GONE);
        root.addView(adSlot,new LinearLayout.LayoutParams(-1,-2));
        setContentView(root);
        // PhoneWindow's decor does not exist until content is installed.
        // Resolve the controller from the attached view, never during early window setup.
        if (Build.VERSION.SDK_INT >= 30) {
            root.post(() -> {
                if (destroyed || !root.isAttachedToWindow()) return;
                WindowInsetsController controller = root.getWindowInsetsController();
                if (controller != null) {
                    controller.show(WindowInsets.Type.systemBars());
                    int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    controller.setSystemBarsAppearance(light, light);
                }
                root.requestApplyInsets();
            });
        }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (web != null && web.canGoBack()) web.goBack();
                else { setEnabled(false); getOnBackPressedDispatcher().onBackPressed(); }
            }
        });
        root.requestApplyInsets();
        if (state == null || web.restoreState(state) == null) web.loadUrl(ENTRY);
    }
    private void configureWeb() {
        web = new WebView(this);
        web.setBackgroundColor(PAPER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (Build.VERSION.SDK_INT >= 26) {
                    Log.e(TAG, "WebView renderer exited; crashed=" + detail.didCrash());
                } else {
                    Log.e(TAG, "WebView renderer exited");
                }
                if (view != web) return false;
                adsSuppressed = true;
                root.removeCallbacks(startAds);
                handler.removeCallbacks(retry);
                root.removeView(view);
                view.destroy();
                web = null;
                if (destroyed) return true;
                if (rendererRestarts++ == 0) {
                    // Rebuild once without optional network initialization.
                    adsStarted = true;
                    safeAd(() -> { if (banner != null) { adSlot.removeAllViews(); banner.destroy(); banner = null; } });
                    adSlot.setVisibility(View.GONE);
                    try {
                        configureWeb();
                        root.addView(web,0,new LinearLayout.LayoutParams(-1,0,1));
                        web.loadUrl(ENTRY);
                        return true;
                    } catch (RuntimeException e) { Log.e(TAG, "WebView recovery failed", e); }
                }
                android.widget.TextView message = new android.widget.TextView(MainActivity.this);
                message.setText("The Bible could not open. Close and reopen the app. If this keeps happening, update Android System WebView.");
                message.setPadding(32,32,32,32);
                root.addView(message,0,new LinearLayout.LayoutParams(-1,0,1));
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri.toString().equals(ENTRY) || uri.toString().startsWith(ENTRY + "#")) return false;
                if ("https".equals(uri.getScheme()) || "mailto".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,uri)); } catch (RuntimeException ignored) { }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileResult != null) fileResult.onReceiveValue(null);
                fileResult = callback;
                try { startActivityForResult(params.createIntent(), FILE_REQUEST); }
                catch (RuntimeException e) { fileResult = null; callback.onReceiveValue(null); }
                return true;
            }
        });
    }
    private void beginConsent() {
        if (destroyed || !resumed || adsStarted || adsSuppressed || root == null || !root.isAttachedToWindow()) return;
        adsStarted = true;
        // Start from the attached native screen; no WebView navigation or user tap is needed.
        Log.i(TAG, "Consent startup requested");
        try {
            consent = UserMessagingPlatform.getConsentInformation(this);
            consent.requestConsentInfoUpdate(this,new ConsentRequestParameters.Builder().build(),
                () -> {
                    if (destroyed || adsSuppressed) return;
                    safeAd(() -> {
                        updatePrivacy();
                        UserMessagingPlatform.loadAndShowConsentFormIfRequired(this,error -> {
                            if (!destroyed && !adsSuppressed) safeAd(() -> { updatePrivacy(); maybeStartAds(); });
                        });
                    });
                },
                error -> { if (!destroyed && !adsSuppressed) safeAd(() -> { updatePrivacy(); maybeStartAds(); }); });
            // UMP may already have valid consent from a previous session.
            // canRequestAds() is authoritative; never bypass a required consent flow.
            if (consent.canRequestAds()) maybeStartAds();
        } catch (RuntimeException | LinkageError error) { Log.e(TAG,"Consent startup failed",error); adSlot.setVisibility(View.GONE); }
    }
    private void safeAd(Runnable action) {
        try { action.run(); }
        catch (RuntimeException | LinkageError error) {
            Log.e(TAG,"Optional advertising operation failed",error);
            if (adSlot != null) adSlot.setVisibility(View.GONE);
        }
    }
    private void updatePrivacy() {
        privacy.setVisibility(consent != null &&
            consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
            ? View.VISIBLE : View.GONE);
    }
    private void maybeStartAds() {
        if (destroyed || adsSuppressed || consent == null || !consent.canRequestAds()) return;
        if (initialized) { if (banner == null) createBanner(); return; }
        if (initializing) return;
        initializing = true;
        new Thread(() -> {
            try {
                MobileAds.initialize(getApplicationContext(),status -> runOnUiThread(() -> {
                    if (destroyed) return;
                    initialized = true; initializing = false;
                    safeAd(() -> { if (consent.canRequestAds()) createBanner(); });
                }));
            } catch (RuntimeException | LinkageError e) { Log.e(TAG,"Ads initialization failed",e); runOnUiThread(() -> initializing = false); }
        },"atb-ads-init").start();
    }
    private void createBanner() {
        if (destroyed || adsSuppressed || banner != null || consent == null || !consent.canRequestAds()) return;
        try {
            banner = new AdView(this);
            banner.setAdUnitId(BuildConfig.BANNER_UNIT);
            banner.setAdSize(AdSize.BANNER);
            adSlot.addView(banner,new LinearLayout.LayoutParams(-2,-2));
            banner.setAdListener(new AdListener() {
                @Override public void onAdLoaded() {
                    if (destroyed || adsSuppressed || banner == null) return;
                    retries = 0; handler.removeCallbacks(retry);
                    adSlot.setVisibility(View.VISIBLE);
                    adSlot.requestLayout();
                    root.requestLayout();
                    Log.i(TAG, "Banner loaded and displayed");
                }
                @Override public void onAdFailedToLoad(LoadAdError error) {
                    if (destroyed) return;
                    adSlot.setVisibility(View.GONE);
                    handler.removeCallbacks(retry);
                    if (retries < 6 && resumed) {
                        long delay = Math.min(300000L,30000L * (1L << retries++));
                        handler.postDelayed(retry,delay);
                    }
                }
            });
            requestBanner();
        } catch (RuntimeException e) {
            if (banner != null) { adSlot.removeAllViews(); banner.destroy(); banner = null; }
            adSlot.setVisibility(View.GONE);
        }
    }
    private void requestBanner() {
        if (destroyed || adsSuppressed || banner == null || consent == null || !consent.canRequestAds()) return;
        Bundle extras = new Bundle();
        extras.putString("npa","1"); // No personalized ad requests; no Bible search data supplied.
        try {
            Log.i(TAG, "Banner request started");
            banner.loadAd(new AdRequest.Builder().addNetworkExtrasBundle(AdMobAdapter.class,extras).build());
        }
        catch (RuntimeException e) { adSlot.setVisibility(View.GONE); }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (request == FILE_REQUEST && fileResult != null) {
            ValueCallback<Uri[]> callback = fileResult; fileResult = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state); if (web != null) web.saveState(state);
    }
    @Override protected void onPause() {
        resumed = false; handler.removeCallbacks(retry);
        if (root != null) root.removeCallbacks(startAds);
        safeAd(() -> { if (banner != null) banner.pause(); });
        if (web != null) web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume(); resumed = true;
        if (web != null) web.onResume();
        if (!adsStarted && !adsSuppressed && root != null) {
            root.post(startAds);
        }
        safeAd(() -> { if (banner != null) { banner.resume(); if (adSlot.getVisibility()!=View.VISIBLE && retries < 6) handler.postDelayed(retry,30000L); } });
    }
    @Override protected void onDestroy() {
        destroyed = true; handler.removeCallbacksAndMessages(null);
        if (root != null) root.removeCallbacks(startAds);
        if (fileResult != null) { fileResult.onReceiveValue(null); fileResult = null; }
        safeAd(() -> { if (banner != null) { adSlot.removeAllViews(); banner.destroy(); banner = null; } });
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
