using System;
using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Feel
{
    public enum Sfx { Coin, Drawer, Scan, Restock, Error, Walkout, Goal, TierUp, Buyout, Franchise, Door, Purchase, Tap }

    /// <summary>Plays one-shots with light pitch variation, crossfades music and the rush-hour loop.</summary>
    public class AudioDirector : MonoBehaviour
    {
        public SoundBank bank;
        [Range(0, 1)] public float sfxVolume = 0.8f;
        [Range(0, 1)] public float musicVolume = 0.35f;

        public static AudioDirector Instance { get; private set; }

        AudioSource[] _voices;
        int _next;
        AudioSource _music, _rush;
        float _rushTarget;
        readonly Dictionary<string, AudioClip> _synth = new Dictionary<string, AudioClip>();
        readonly Dictionary<Sfx, float> _lastPlayed = new Dictionary<Sfx, float>();

        void Awake()
        {
            Instance = this;
            _voices = new AudioSource[10];
            for (int i = 0; i < _voices.Length; i++) { _voices[i] = gameObject.AddComponent<AudioSource>(); _voices[i].playOnAwake = false; }
            _music = gameObject.AddComponent<AudioSource>(); _music.loop = true; _music.playOnAwake = false;
            _rush = gameObject.AddComponent<AudioSource>(); _rush.loop = true; _rush.playOnAwake = false; _rush.volume = 0;
        }

        void Start()
        {
            if (bank != null && bank.music != null) { _music.clip = bank.music; _music.Play(); }
            if (bank != null && bank.rushHourLoop != null) { _rush.clip = bank.rushHourLoop; _rush.Play(); }
        }

        void Update()
        {
            float m = Settings.Music ? musicVolume : 0;
            _music.volume = Mathf.MoveTowards(_music.volume, m * (1 - _rushTarget * 0.7f), Time.unscaledDeltaTime);
            _rush.volume = Mathf.MoveTowards(_rush.volume, m * _rushTarget, Time.unscaledDeltaTime);
        }

        public void SetRush(bool on) => _rushTarget = on ? 1 : 0;

        public void Play(Sfx s, int step = 0, float volume = 1f)
        {
            if (!Settings.Sound) return;
            // Same sound less than 40 ms apart just doubles the volume: skip it.
            if (_lastPlayed.TryGetValue(s, out var t) && Time.unscaledTime - t < 0.04f) return;
            _lastPlayed[s] = Time.unscaledTime;

            // Explicit Unity null checks: `??` skips Unity's overloaded == and treats an empty slot as a clip in the Editor.
            var clip = FromBank(s, step);
            if (clip == null) clip = Synth(s, step);
            if (clip == null) return;
            var v = _voices[_next = (_next + 1) % _voices.Length];
            v.pitch = s == Sfx.Scan ? 1f : UnityEngine.Random.Range(0.95f, 1.05f);
            v.PlayOneShot(clip, volume * sfxVolume);
        }

        AudioClip FromBank(Sfx s, int step)
        {
            if (bank == null) return null;
            switch (s)
            {
                case Sfx.Coin: return bank.coinDrop.Length > 0 ? bank.coinDrop[UnityEngine.Random.Range(0, bank.coinDrop.Length)] : null;
                case Sfx.Drawer: return bank.registerDrawer;
                case Sfx.Scan: return bank.scanBeep.Length > 0 ? bank.scanBeep[Mathf.Clamp(step, 0, bank.scanBeep.Length - 1)] : null;
                case Sfx.Restock: return bank.restockThud;
                case Sfx.Error: return bank.uiError;
                case Sfx.Walkout: return bank.walkoutGrumble;
                case Sfx.Goal: return bank.stingGoal;
                case Sfx.TierUp: return bank.stingTierUp;
                case Sfx.Buyout: return bank.stingBuyout;
                case Sfx.Franchise: return bank.stingFranchise;
                case Sfx.Door: return bank.doorChime;
                case Sfx.Purchase: return bank.uiPurchase;
                case Sfx.Tap: return bank.uiTap;
            }
            return null;
        }

        // ------------------------------------------------------------------ placeholder synth
        const int Rate = 44100;

        AudioClip Synth(Sfx s, int step)
        {
            string key = s + ":" + (s == Sfx.Scan ? Mathf.Clamp(step, 0, 5) : 0);
            if (_synth.TryGetValue(key, out var c)) return c;
            float[] data;
            switch (s)
            {
                case Sfx.Coin: data = Notes(new[] { 1318.5f, 1975.5f }, 0.07f, 0.9f, 0.55f); break;          // E6 B6 ding-ding
                case Sfx.Drawer: data = Noise(0.09f, 0.35f, 900f); break;
                case Sfx.Scan: data = Tone(880f * Mathf.Pow(2, Mathf.Clamp(step, 0, 5) / 12f * 2), 0.07f, 0.5f, square: true); break; // rises a tone per combo step
                case Sfx.Restock: data = Tone(110f, 0.14f, 0.9f, drop: 0.5f); break;
                case Sfx.Error: data = Notes(new[] { 311f, 233f }, 0.09f, 0.5f, 0.4f, square: true); break;
                case Sfx.Walkout: data = Tone(160f, 0.35f, 0.5f, drop: 0.6f, square: true); break;
                case Sfx.Goal: data = Notes(new[] { 523.3f, 659.3f, 784f, 1046.5f }, 0.09f, 0.8f, 0.5f); break; // C E G C
                case Sfx.TierUp: data = Notes(new[] { 392f, 523.3f, 659.3f, 784f, 1046.5f, 1318.5f }, 0.085f, 1.2f, 0.5f); break;
                case Sfx.Buyout: data = Mix(Tone(70f, 0.3f, 1f, drop: 0.5f), Notes(new[] { 784f, 1046.5f }, 0.12f, 0.6f, 0.4f)); break;
                case Sfx.Franchise: data = Notes(new[] { 523.3f, 784f, 659.3f, 1046.5f, 1318.5f }, 0.1f, 1.3f, 0.5f); break;
                case Sfx.Door: data = Notes(new[] { 1568f, 1318.5f }, 0.16f, 0.6f, 0.3f); break;
                case Sfx.Purchase: data = Notes(new[] { 659.3f, 987.8f }, 0.06f, 0.35f, 0.45f); break;
                default: data = Tone(1200f, 0.03f, 0.3f); break;
            }
            c = AudioClip.Create("synth_" + key, data.Length, 1, Rate, false);
            c.SetData(data, 0);
            _synth[key] = c;
            return c;
        }

        static float[] Tone(float hz, float secs, float vol, float drop = 0f, bool square = false)
        {
            int n = Mathf.CeilToInt(secs * Rate);
            var d = new float[n];
            double ph = 0;
            for (int i = 0; i < n; i++)
            {
                float t = (float)i / n;
                float f = hz * (1 - drop * t);
                ph += 2 * Math.PI * f / Rate;
                float w = square ? (Math.Sin(ph) >= 0 ? 0.6f : -0.6f) : (float)Math.Sin(ph);
                float env = Mathf.Min(1, i / (Rate * 0.004f)) * Mathf.Pow(1 - t, 2);
                d[i] = w * env * vol * 0.6f;
            }
            return d;
        }

        static float[] Notes(float[] hz, float each, float tail, float vol, bool square = false)
        {
            int step = Mathf.CeilToInt(each * Rate);
            int tailN = Mathf.CeilToInt(tail * Rate * 0.5f);
            var d = new float[step * (hz.Length - 1) + tailN];
            for (int k = 0; k < hz.Length; k++)
            {
                var tone = Tone(hz[k], (k == hz.Length - 1 ? tailN : step * 2) / (float)Rate, vol, 0, square);
                for (int i = 0; i < tone.Length && k * step + i < d.Length; i++) d[k * step + i] += tone[i];
            }
            return d;
        }

        static float[] Noise(float secs, float vol, float lowpass)
        {
            int n = Mathf.CeilToInt(secs * Rate);
            var d = new float[n];
            var rng = new System.Random(7);
            float a = Mathf.Clamp01(2 * Mathf.PI * lowpass / Rate), y = 0;
            for (int i = 0; i < n; i++)
            {
                float x = (float)(rng.NextDouble() * 2 - 1);
                y += a * (x - y);
                d[i] = y * vol * 3 * Mathf.Pow(1 - (float)i / n, 3);
            }
            return d;
        }

        static float[] Mix(float[] a, float[] b)
        {
            var d = new float[Math.Max(a.Length, b.Length)];
            for (int i = 0; i < d.Length; i++) d[i] = (i < a.Length ? a[i] : 0) + (i < b.Length ? b[i] : 0);
            return d;
        }
    }
}
