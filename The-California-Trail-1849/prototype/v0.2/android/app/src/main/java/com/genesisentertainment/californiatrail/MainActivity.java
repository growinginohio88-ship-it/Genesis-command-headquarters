package com.genesisentertainment.californiatrail;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
public class MainActivity extends Activity {
    private WebView game;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        game = new WebView(this);
        game.getSettings().setJavaScriptEnabled(true);
        game.getSettings().setDomStorageEnabled(true);
        game.getSettings().setAllowFileAccess(false);
        game.getSettings().setAllowContentAccess(false);
        game.getSettings().setMediaPlaybackRequiresUserGesture(true);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        setContentView(game);
        game.loadUrl("file:///android_asset/index.html");
    }
    @Override public void onPause() {
        if (game != null) { game.evaluateJavascript("try { if(S){save();stop();render()} if(ac) ac.suspend() } catch(e){}", null); game.onPause(); }
        super.onPause();
    }
    @Override public void onResume() { super.onResume(); if(game!=null){game.onResume();game.evaluateJavascript("try { if(audioOn&&ac) ac.resume() } catch(e){}",null);} }
    @Override public void onBackPressed() {
        if(game!=null) game.evaluateJavascript("try { if(S) save(); if(screen==='title') { 'exit' } else { go('title'); 'menu' } } catch(e) { 'exit' }", value -> { if ("\"exit\"".equals(value)) finish(); });
        else finish();
    }
}
