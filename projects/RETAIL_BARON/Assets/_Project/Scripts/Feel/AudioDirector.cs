using System;
using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Feel
{
    public enum Sfx { Coin, Drawer, Scan, Restock, Error, Walkout, Goal, TierUp, Buyout, Franchise, Door, Purchase, Tap, Chuckle, Footstep, Basket, Happy, SheetOpen, SheetClose, Caught }

    /// <summary>Plays one-shots with light pitch variation, crossfades music and the rush-hour loop.</summary>
    public class AudioDirector : MonoBehaviour
    {
        public SoundBank bank;
        [Range(0, 1)] public float sfxVolume = 0.8f;
        // RB-2.8.1: the scene serializes musicVolume = 0.35, which put the old
        // -14 LUFS loops only ~9 dB under full-scale SFX. MusicTrim is applied
        // on top of the serialized value so music sits well under SFX whatever
        // the scene says: effective store level = 0.35 * 0.65 ~= 0.23 (-13 dB).
        // Outsourced tracks mastered to the brief (-16 LUFS) land at ~-29 LUFS
        // in game. Raise MusicTrim, not the scene value, if Mark wants more.
        [Range(0, 1)] public float musicVolume = 0.35f;
        const float MusicTrim = 0.65f;
        [Range(0, 1)] public float ambienceVolume = 0.15f;

        public static AudioDirector Instance { get; private set; }

        AudioSource[] _voices;
        int _next;
        // RB-2.8.1: two music sources so every track change (title -> store,
        // A/B rotation, Town, music-choice) crossfades instead of hard-cutting.
        AudioSource[] _musicSrc;
        int _musicCur;
        AudioSource _music => _musicSrc[_musicCur];
        AudioSource _rush, _amb;
        float _modeScale = 0.9f;   // title/town sit a touch under the store level
        float _rushTarget;
        float _lastStepAt = -1f;
        bool _inTown;
        // Revamp 2.7 music: the game boots to the title/menu, so Start plays the
        // calm Title variant (bank.townMusic) until title mode ends; in the store,
        // bank.music and bank.musicAlt rotate at each natural loop boundary.
        bool _titleMode;
        bool _onAltTrack;
        float _lastMusicTime;
        readonly Dictionary<string, AudioClip> _synth = new Dictionary<string, AudioClip>();
        readonly Dictionary<Sfx, float> _lastPlayed = new Dictionary<Sfx, float>();

        void Awake()
        {
            Instance = this;
            _voices = new AudioSource[10];
            for (int i = 0; i < _voices.Length; i++) { _voices[i] = gameObject.AddComponent<AudioSource>(); _voices[i].playOnAwake = false; }
            _musicSrc = new AudioSource[2];
            for (int i = 0; i < _musicSrc.Length; i++)
            {
                _musicSrc[i] = gameObject.AddComponent<AudioSource>();
                _musicSrc[i].loop = true; _musicSrc[i].playOnAwake = false;
                // RB-2.8.1 fix: sources default to volume 1 and Update only
                // fades down at ~1/s, so 2.8 blasted music at full volume for
                // the first ~0.65 s. Start silent; Update fades in.
                _musicSrc[i].volume = 0;
            }
            _rush = gameObject.AddComponent<AudioSource>(); _rush.loop = true; _rush.playOnAwake = false; _rush.volume = 0;
            _amb = gameObject.AddComponent<AudioSource>(); _amb.loop = true; _amb.playOnAwake = false; _amb.volume = 0;
        }

        void Start()
        {
            // Boot lands on the title/menu screen: play the calm Title variant
            // (bank.townMusic) first; ExitTitle() swaps to the store rotation.
            _titleMode = bank != null && bank.townMusic != null;
            var boot = _titleMode ? bank.townMusic : (bank != null ? bank.music : null);
            _modeScale = _titleMode ? 0.9f : 1f;
            if (boot != null) { _music.clip = boot; _music.Play(); }
            if (bank != null && bank.rushHourLoop != null) { _rush.clip = bank.rushHourLoop; _rush.Play(); }
            if (bank != null && bank.storeAmbience != null) { _amb.clip = bank.storeAmbience; _amb.Play(); }
        }

        /// <summary>RB-2.8 (#14): the player's music choice from the Sandbox
        /// sheet — 0 House Band (the A/B rotation), 1 Quiet (the calm title
        /// arrangement in-store), 2 Classical (arrangement B only), 3 Off.
        /// The HUD mirrors Sim.Sandbox.MusicChoice here every frame.</summary>
        public int MusicChoice28
        {
            get => _musicChoice28;
            set
            {
                if (value == _musicChoice28) return;
                _musicChoice28 = value;
                if (!_titleMode && !_inTown) PlayMusic(StoreTrack());
            }
        }
        int _musicChoice28;

        /// <summary>The store arrangement currently in rotation (A or B).</summary>
        AudioClip StoreTrack()
        {
            if (bank == null) return null;
            if (_musicChoice28 == 1 && bank.townMusic != null) return bank.townMusic;
            if (_musicChoice28 == 2 && bank.musicAlt != null) return bank.musicAlt;
            return _onAltTrack && bank.musicAlt != null ? bank.musicAlt : bank.music;
        }

        void PlayMusic(AudioClip clip)
        {
            if (clip == null) return;
            if (_music.clip == clip)
            {
                if (!_music.isPlaying) _music.Play();
            }
            else
            {
                // Crossfade: start the new clip on the idle source at volume 0;
                // Update ramps it up while the old source ramps down and stops.
                _musicCur = 1 - _musicCur;
                _music.clip = clip;
                _music.volume = 0;
                _music.Play();
            }
            _lastMusicTime = 0f;
        }

        /// <summary>Leaves title mode and starts the store rotation (unless in Town).</summary>
        void ExitTitle()
        {
            if (!_titleMode) return;
            _titleMode = false;
            _modeScale = 1f;
            if (!_inTown) PlayMusic(StoreTrack());
        }

        /// <summary>Revamp 2.7: explicit title/store music switch. GameHud's
        /// HideMenu21 calls SetTitle(false) on store entry — POLISH #1 (D1)
        /// put the call on the Play path; POLISH #2 (R2-3) centralised it in
        /// HideMenu21 so the Settings/Goals/Promote medallions hand over too.
        /// Before D1, the Title theme looped in-store until the first sale
        /// SFX, a rush, or a Town visit.
        /// Title mode also ends on its own at the first SetTown call or rush hour.</summary>
        public void SetTitle(bool title)
        {
            if (title)
            {
                _titleMode = bank != null && bank.townMusic != null;
                _modeScale = 0.9f;
                if (_titleMode && !_inTown) PlayMusic(bank.townMusic);
            }
            else ExitTitle();
        }

        void Update()
        {
            // Settings.Music is the Music toggle (PlayerPrefs "rb_music");
            // choice 3 in the Sandbox sheet is also Off. Either one fades all
            // music + rush to silence here, every frame, no restart needed.
            float m = Settings.Music && _musicChoice28 != 3 ? musicVolume * MusicTrim : 0;
            // RB-2.8.1: during rush hour the store theme ducks to silence and
            // the rush loop takes over. The old 70% duck left two loops in
            // different keys/tempos audible at once, which clashed badly.
            // Fade out faster than in so mute/duck feels responsive.
            for (int i = 0; i < _musicSrc.Length; i++)
            {
                float target = i == _musicCur ? m * _modeScale * (1 - _rushTarget) : 0;
                float rate = target < _musicSrc[i].volume ? 0.9f : 0.45f;
                _musicSrc[i].volume = Mathf.MoveTowards(_musicSrc[i].volume, target, rate * Time.unscaledDeltaTime);
                if (i != _musicCur && _musicSrc[i].volume <= 0.001f && _musicSrc[i].isPlaying) _musicSrc[i].Stop();
            }
            float rushTarget = m * _rushTarget * 1.1f;
            _rush.volume = Mathf.MoveTowards(_rush.volume, rushTarget,
                (rushTarget < _rush.volume ? 0.9f : 0.45f) * Time.unscaledDeltaTime);
            // Ambience is room tone, not music: it follows the Sound toggle.
            float a = Settings.Sound ? ambienceVolume : 0;
            _amb.volume = Mathf.MoveTowards(_amb.volume, a, Time.unscaledDeltaTime);
            // Store rotation: when the current store arrangement wraps back to
            // the top of its loop, crossfade to the other arrangement (A <-> B).
            // RB-2.8.1: only in Auto/House Band (-1/0); Quiet/Classical are
            // pinned choices and must not rotate away.
            if (!_inTown && !_titleMode && _musicChoice28 <= 0 && bank != null && bank.musicAlt != null && _music.isPlaying)
            {
                if (_music.time < _lastMusicTime)
                {
                    _onAltTrack = !_onAltTrack;
                    PlayMusic(StoreTrack());
                }
                _lastMusicTime = _music.time;
            }
        }

        public void SetRush(bool on)
        {
            _rushTarget = on ? 1 : 0;
            // A rush hour can only happen in an open store — the menu is gone.
            if (on) ExitTitle();
        }

        /// <summary>RB-U07: while the player visits a rival in Town, the TownTheme loop
        /// replaces the store theme on the same music source; returning restores it.</summary>
        public void SetTown(bool inTown, string rivalId = null)
        {
            _inTown = inTown;
            // Visiting Town (or returning from it) means the title menu is gone.
            _titleMode = false;
            _modeScale = inTown ? 0.85f : 1f;
            if (bank == null) return;
            var ambience = !inTown ? bank.storeAmbience : rivalId == "voltage" ? bank.voltageAmbience : rivalId == "pagequill" ? bank.pageQuillAmbience : rivalId == "bloom" ? bank.bloomAmbience : bank.storeAmbience;
            if (ambience == null) ambience = bank.storeAmbience;
            if (_amb != null && _amb.clip != ambience) { _amb.clip = ambience; if (ambience != null) _amb.Play(); else _amb.Stop(); }
            var target = inTown ? bank.townMusic : StoreTrack();
            if (target != null && _music.clip != target) PlayMusic(target);
        }

        /// <summary>RB-U07: one footstep, called by PuppetRig on each gait beat. Globally
        /// throttled so a busy floor ticks softly instead of machine-gunning.</summary>
        public void PlayFootstep()
        {
            if (!Settings.Sound) return;
            if (Time.unscaledTime - _lastStepAt < 0.17f) return;
            _lastStepAt = Time.unscaledTime;
            Play(Sfx.Footstep, 0, 0.45f);
        }

        public void Play(Sfx s, int step = 0, float volume = 1f)
        {
            // A sale or a checkout scan can only happen in a trading store, so
            // the title menu is gone: hand the music over to the store rotation.
            if (s == Sfx.Coin || s == Sfx.Scan) ExitTitle();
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
                case Sfx.Chuckle: return bank.baronChuckle;
                case Sfx.Footstep: return bank.footsteps.Length > 0 ? bank.footsteps[UnityEngine.Random.Range(0, bank.footsteps.Length)] : null;
                case Sfx.Basket: return bank.basketRattle;
                case Sfx.Happy: return bank.shopperHappy;
                case Sfx.SheetOpen: return bank.sheetOpen;
                case Sfx.SheetClose: return bank.sheetClose;
                case Sfx.Caught: return bank.thiefCaught;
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
                case Sfx.Chuckle: data = Notes(new[] { 659.3f, 587.3f, 783.9f, 587.3f }, 0.07f, 0.5f, 0.4f); break; // a jolly ha-ha-ha
                case Sfx.Footstep: data = Noise(0.05f, 0.22f, 480f); break;
                case Sfx.Basket: data = Noise(0.09f, 0.3f, 1700f); break;
                case Sfx.Happy: data = Notes(new[] { 523.3f, 659.3f }, 0.11f, 0.4f, 0.35f); break;
                case Sfx.SheetOpen: data = Notes(new[] { 392f, 523.3f }, 0.05f, 0.3f, 0.35f); break;
                case Sfx.SheetClose: data = Notes(new[] { 523.3f, 392f }, 0.05f, 0.3f, 0.35f); break;
                case Sfx.Caught: data = Notes(new[] { 987.8f, 987.8f, 1318.5f }, 0.07f, 0.5f, 0.45f, square: true); break; // RB-W4: a bright "gotcha!" whistle-blip (synth fallback — no bank clip assigned yet)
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
