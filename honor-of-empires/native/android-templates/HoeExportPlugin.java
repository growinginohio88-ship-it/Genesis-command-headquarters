package com.honorofempires.game;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "HoeExport")
public class HoeExportPlugin extends Plugin {
    @PluginMethod
    public void setOrientation(PluginCall call) {
        String mode = call.getString("mode", "auto");
        int requested = "portrait".equals(mode) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT :
            "landscape".equals(mode) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE :
            android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR;
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(requested);
            call.resolve();
        });
    }
    @PluginMethod
    public void saveText(PluginCall call) {
        String text = call.getString("text");
        String name = call.getString("name");
        if (text == null || name == null || name.isEmpty()) { call.reject("Missing export data"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(name.endsWith(".json") ? "application/json" : "application/octet-stream");
        intent.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "saveResult");
    }
    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject reply = new JSObject(); reply.put("cancelled", true); call.resolve(reply); return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) { call.reject("No document selected"); return; }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "w")) {
            if (out == null) { call.reject("Cannot write selected document"); return; }
            out.write(call.getString("text").getBytes(StandardCharsets.UTF_8)); out.flush();
            JSObject reply = new JSObject(); reply.put("cancelled", false); call.resolve(reply);
        } catch (Exception e) { call.reject("Export failed", e); }
    }
}
