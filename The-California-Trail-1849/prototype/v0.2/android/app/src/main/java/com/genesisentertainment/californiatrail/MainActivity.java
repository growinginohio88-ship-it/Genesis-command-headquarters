package com.genesisentertainment.californiatrail;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final int IMPORT_SAVE = 401, EXPORT_SAVE = 402, MAX_SAVE = 2 * 1024 * 1024;
    private WebView game;
    private int importSlot = 0;
    private String pendingExport;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        game = new WebView(this);
        game.getSettings().setJavaScriptEnabled(true);
        game.getSettings().setDomStorageEnabled(true);
        game.getSettings().setAllowFileAccess(false);
        game.getSettings().setAllowContentAccess(false);
        game.getSettings().setBlockNetworkLoads(true);
        game.getSettings().setMediaPlaybackRequiresUserGesture(true);
        game.setWebChromeClient(new WebChromeClient());
        game.addJavascriptInterface(new GameFiles(), "GameFiles");
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.startsWith("file:///android_asset/");
            }
        });
        setContentView(game);
        game.loadUrl("file:///android_asset/index.html");
    }
    private void notifyFile(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }
    private boolean localGame() { return game != null && game.getUrl() != null && game.getUrl().startsWith("file:///android_asset/"); }
    // Storage Access Framework: explicit user-selected files, no broad storage permissions.
    private final class GameFiles {
        @JavascriptInterface public void importSave(int slot) {
            runOnUiThread(() -> {
                if (!localGame() || slot < 1 || slot > 3 || importSlot != 0 || pendingExport != null) return;
                importSlot = slot;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(pick, IMPORT_SAVE); }
                catch (Exception e) { importSlot = 0; notifyFile("File picker unavailable."); }
            });
        }
        @JavascriptInterface public void exportSave(String name, String raw) {
            runOnUiThread(() -> {
                if (!localGame() || importSlot != 0 || pendingExport != null || raw == null) return;
                if (raw.getBytes(StandardCharsets.UTF_8).length > MAX_SAVE) { notifyFile("Save is too large to export."); return; }
                pendingExport = raw;
                String safeName = name != null && name.matches("california-trail-[a-zA-Z0-9_-]+\\.json") ? name : "california-trail-save.json";
                Intent pick = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, safeName);
                try { startActivityForResult(pick, EXPORT_SAVE); }
                catch (Exception e) { pendingExport = null; notifyFile("File picker unavailable."); }
            });
        }
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != IMPORT_SAVE && requestCode != EXPORT_SAVE) return;
        Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (requestCode == IMPORT_SAVE) {
            int selected = importSlot; importSlot = 0;
            if (uri == null || selected == 0) return;
            try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                if (in == null) throw new Exception("Cannot open file");
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) != -1) {
                    if (bytes.size() + count > MAX_SAVE) throw new Exception("Save exceeds 2 MB");
                    bytes.write(buffer, 0, count);
                }
                String raw = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
                if (localGame()) game.evaluateJavascript("importNativeSave(" + JSONObject.quote(raw) + "," + selected + ")", null);
            } catch (Exception e) { notifyFile("Could not read the save file."); }
        } else {
            String raw = pendingExport; pendingExport = null;
            if (uri == null || raw == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new Exception("Cannot open file");
                out.write(raw.getBytes(StandardCharsets.UTF_8));
                notifyFile("Journey exported.");
            } catch (Exception e) { notifyFile("Could not export the save."); }
        }
    }
    @Override public void onPause() {
        if (game != null) { game.evaluateJavascript("try { suspendGame() } catch(e){}", null); game.onPause(); }
        super.onPause();
    }
    @Override public void onResume() { super.onResume(); if(game!=null){game.onResume();game.evaluateJavascript("try { resumeGame() } catch(e){}",null);} }
    @Override public void onBackPressed() {
        if(game!=null) game.evaluateJavascript("try { nativeBack() } catch(e) { 'exit' }", value -> { if ("\"exit\"".equals(value)) finish(); });
        else finish();
    }
    @Override protected void onDestroy() {
        if (game != null) { game.removeJavascriptInterface("GameFiles"); game.destroy(); game = null; }
        super.onDestroy();
    }
}
