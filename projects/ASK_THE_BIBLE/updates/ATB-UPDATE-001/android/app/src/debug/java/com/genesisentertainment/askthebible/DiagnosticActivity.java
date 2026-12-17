package com.genesisentertainment.askthebible;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.widget.TextView;
import android.widget.ScrollView;
import android.util.Log;
public final class DiagnosticActivity extends Activity {
    private WebView web;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        String stage="creating Android WebView";
        try {
            web=new WebView(this);
            stage="configuring WebView";
            WebSettings settings=web.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            web.setWebViewClient(new WebViewClient(){
                @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                    if(r.isForMainFrame()) showFailure("loading offline Bible",new IllegalStateException(e.getDescription().toString()));
                }
                @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){
                    showFailure("WebView renderer stopped",new IllegalStateException("Android WebView process exited"));
                    v.destroy();web=null;return true;
                }
            });
            stage="attaching WebView";
            setContentView(web);
            stage="loading verified offline Bible";
            web.loadUrl("file:///android_asset/index.html");
        } catch(RuntimeException | LinkageError e){showFailure(stage,e);}
    }
    private void showFailure(String stage,Throwable error){
        Log.e("ATBDiagnostic",stage,error);
        TextView text=new TextView(this);
        text.setPadding(28,40,28,28);
        text.setTextSize(15);
        text.setTextIsSelectable(true);
        text.setText("Ask the Bible startup diagnostic\n\nStage: "+stage+"\nAndroid API: "+android.os.Build.VERSION.SDK_INT+"\n\n"+Log.getStackTraceString(error));
        ScrollView scroll=new ScrollView(this);scroll.addView(text);setContentView(scroll);
    }
    @Override public void onBackPressed(){if(web!=null && web.canGoBack())web.goBack();else super.onBackPressed();}
}
