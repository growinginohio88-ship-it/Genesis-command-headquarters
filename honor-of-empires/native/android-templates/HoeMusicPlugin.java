package com.honorofempires.game;
import java.io.File;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
@CapacitorPlugin(name="HoeMusic")
public class HoeMusicPlugin extends Plugin {
  @PluginMethod public void availableTracks(PluginCall call) {
    JSObject tracks=new JSObject();
    try {
      AssetPackLocation loc=AssetPackManagerFactory.getInstance(getContext()).getPackLocation("hoe_music");
      if(loc!=null&&loc.assetsPath()!=null) {
        File folder=new File(loc.assetsPath(),"music");
        File[] files=folder.listFiles();
        if(files!=null)for(File f:files) {
          if(f.isFile()&&f.getName().matches("[a-z0-9_]+\\.webm")) tracks.put("music/"+f.getName(),f.getAbsolutePath());
        }
      }
    } catch(Exception ignored) { /* base soundtrack remains available offline */ }
    JSObject result=new JSObject();result.put("tracks",tracks);call.resolve(result);
  }
}
