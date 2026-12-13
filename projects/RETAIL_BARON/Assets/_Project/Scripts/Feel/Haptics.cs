using UnityEngine;

namespace RetailBaron.Feel
{
    /// <summary>Player options kept in PlayerPrefs: sound, music, haptics.</summary>
    public static class Settings
    {
        public static bool Sound { get => PlayerPrefs.GetInt("rb_sound", 1) == 1; set { PlayerPrefs.SetInt("rb_sound", value ? 1 : 0); PlayerPrefs.Save(); } }
        public static bool Music { get => PlayerPrefs.GetInt("rb_music", 1) == 1; set { PlayerPrefs.SetInt("rb_music", value ? 1 : 0); PlayerPrefs.Save(); } }
        public static bool HapticsOn { get => PlayerPrefs.GetInt("rb_haptics", 1) == 1; set { PlayerPrefs.SetInt("rb_haptics", value ? 1 : 0); PlayerPrefs.Save(); } }
    }

    /// <summary>
    /// The haptic patterns from RB_Juice_Haptics_Spec.csv. On Android uses VibrationEffect with amplitude
    /// (API 26+); on iOS falls back to the system vibration for the heavy patterns only, because a full
    /// vibration on every sale would feel bad. A Core Haptics plugin can replace <see cref="Play"/> later.
    /// </summary>
    public static class Haptics
    {
        public enum Pattern { LightImpact, SelectionTick, MediumImpact, DoubleTapWarn, HeavyThud, SuccessChord, FanfareBurst, RhythmicPulse, StampSlam, LightSparkle }

        // timings in ms: off, on, off, on...  amplitudes 0..255 per on-segment
        static long[] Timings(Pattern p, int comboStep)
        {
            switch (p)
            {
                case Pattern.LightImpact: return new long[] { 0, 15 };
                case Pattern.SelectionTick: return new long[] { 0, 10 };
                case Pattern.MediumImpact: return new long[] { 0, 22 };
                case Pattern.DoubleTapWarn: return new long[] { 0, 18, 40, 18 };
                case Pattern.HeavyThud: return new long[] { 0, 35 };
                case Pattern.SuccessChord: return new long[] { 0, 20, 30, 30, 30, 45 };
                case Pattern.FanfareBurst: return new long[] { 0, 30, 25, 25, 25, 30, 25, 60 };
                case Pattern.RhythmicPulse: return new long[] { 0, 25, 60, 25 };
                case Pattern.StampSlam: return new long[] { 0, 55 };
                case Pattern.LightSparkle: return new long[] { 0, 25, 20, 20, 20, 15 };
            }
            return new long[] { 0, 10 };
        }

        static int[] Amps(Pattern p, int segments, int comboStep)
        {
            float a;
            switch (p)
            {
                case Pattern.LightImpact: a = 0.45f; break;
                case Pattern.SelectionTick: a = Mathf.Min(1f, 0.35f * (1 + 0.1f * comboStep)); break;
                case Pattern.MediumImpact: a = 0.65f; break;
                case Pattern.DoubleTapWarn: a = 0.70f; break;
                case Pattern.HeavyThud: a = 0.85f; break;
                case Pattern.StampSlam: a = 1f; break;
                default: a = 0.6f; break;
            }
            var amps = new int[segments];
            for (int i = 0; i < segments; i++)
            {
                bool on = i % 2 == 1;
                float k = p == Pattern.SuccessChord || p == Pattern.FanfareBurst ? 0.5f + 0.5f * i / Mathf.Max(1, segments - 1) : 1f; // ascending
                amps[i] = on ? Mathf.Clamp(Mathf.RoundToInt(a * k * 255), 1, 255) : 0;
            }
            return amps;
        }

        static float _lastAt;

        public static void Play(Pattern p, int comboStep = 0)
        {
            if (!Settings.HapticsOn) return;
            // Don't stack buzzes: selection ticks and light impacts at most ~12 a second.
            if ((p == Pattern.SelectionTick || p == Pattern.LightImpact) && Time.unscaledTime - _lastAt < 0.08f) return;
            _lastAt = Time.unscaledTime;
#if UNITY_ANDROID && !UNITY_EDITOR
            if (Time.frameCount < 0) Handheld.Vibrate(); // never runs; makes Unity add the VIBRATE permission
            try
            {
                var t = Timings(p, comboStep);
                var amps = Amps(p, t.Length, comboStep);
                using (var player = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = player.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var vib = activity.Call<AndroidJavaObject>("getSystemService", "vibrator"))
                {
                    if (vib == null) return;
                    using (var ver = new AndroidJavaClass("android.os.Build$VERSION"))
                    {
                        if (ver.GetStatic<int>("SDK_INT") >= 26)
                            using (var fx = new AndroidJavaClass("android.os.VibrationEffect"))
                            using (var effect = fx.CallStatic<AndroidJavaObject>("createWaveform", t, amps, -1))
                                vib.Call("vibrate", effect);
                        else vib.Call("vibrate", t, -1);
                    }
                }
            }
            catch (System.Exception) { /* some devices have no vibrator service */ }
#elif UNITY_IOS && !UNITY_EDITOR
            if (p == Pattern.HeavyThud || p == Pattern.StampSlam || p == Pattern.FanfareBurst) Handheld.Vibrate();
#endif
        }
    }
}
