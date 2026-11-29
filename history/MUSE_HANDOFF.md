# Honor of Empires 4.1 — Muse / Desktop Handoff

Drop the contents of this archive directly into the root of `HonorOfEmpires_Build_4.1/` (alongside `package.json`), then run:

```bash
chmod +x build_android_release.sh
./build_android_release.sh
```

What this executes in one pass:
1. **Downloads 32 verified CC-BY 4.0 Kevin MacLeod tracks** (2 Peace + 2 War for each of the 8 eras, 104 minutes 42 seconds of additional music of music) into `src/audio/music/`, loudness-normalizes them to `-18 LUFS` (`128 kbps`) if `ffmpeg` is available, and wires them automatically into `src/ui/music.js`.
2. **Applies your App Icon & Feature Graphic** (if saved as `store_assets/app_icon.jpg` and `store_assets/feature_graphic.jpg`).
3. **Installs Capacitor, runs `npm run verify`**, initializes `android/` with **Android 16 (API 36)** (`android-templates/variables.gradle`), generates all Android adaptive icon densities and splash screens, and builds `android/app/build/outputs/bundle/release/app-release.aab`.
