using System;
using RetailBaron.Data;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Core
{
    /// <summary>
    /// Owns the simulation: loads or starts a game, ticks it every frame, saves, and works out
    /// offline earnings when the app comes back. Views read <see cref="Sim"/> and its events.
    /// </summary>
    [DefaultExecutionOrder(-100)]
    public class GameLoop : MonoBehaviour
    {
        [Tooltip("Optional. Leave empty to use the prototype defaults.")]
        public EconomyAsset economyAsset;
        [Tooltip("Game speed multiplier for testing. 1 = normal.")]
        [Range(0.5f, 20f)] public float timeScale = 1f;
        public float autosaveSeconds = 5f;

        public StoreSimulation Sim { get; private set; }
        public Economy Economy { get; private set; }

        /// <summary>Fired when Sim is replaced (new game, load, franchise). Views rebuild themselves.</summary>
        public event Action<StoreSimulation> SimChanged;
        /// <summary>Fired when offline earnings have been banked and a receipt is ready.</summary>
        public event Action<OfflineReport> OfflineEarningsReady;

        public OfflineReport PendingOffline { get; private set; }

        float _saveTimer;
        DateTime _pausedAtUtc;

        void Awake()
        {
            Application.targetFrameRate = 60;
            Economy = economyAsset != null ? economyAsset.economy : EconomyDefaults.Create();
            var saved = SaveService.Load();
            if (saved != null)
            {
                SetSim(saved.Restore(Economy));
                long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                if (saved.savedAtUnixSecs > 0 && saved.savedAtUnixSecs <= now)
                    OfferOffline(now - saved.savedAtUnixSecs);
            }
            else SetSim(StoreSimulation.NewGame(Economy));
        }

        void SetSim(StoreSimulation s)
        {
            Sim = s;
            SimChanged?.Invoke(s);
        }

        void OfferOffline(double secondsAway)
        {
            var r = Sim.ComputeOffline(secondsAway);
            if (r.Total <= 0 && !r.NoCashier) return;
            if (r.Seconds <= 60) return;
            // Bank before showing the receipt: autosave, force-close or new gameplay cannot lose
            // or recalculate this trip against a changed inventory.
            Sim.CollectOffline(r);
            PendingOffline = r;
            Save();
            OfflineEarningsReady?.Invoke(r);
        }

        public void CollectOffline()
        {
            if (PendingOffline == null) return;
            // Earnings were already credited and saved when the receipt was created.
            PendingOffline = null;
        }

        void Update()
        {
            if (Sim == null || _pausedAtUtc != default || PendingOffline != null) return;
            float dt = Mathf.Min(Time.deltaTime, 0.1f) * timeScale;
            // Sub-step large frames so fast-forwarding stays accurate.
            while (dt > 0)
            {
                float step = Mathf.Min(dt, 0.05f);
                Sim.Tick(step);
                dt -= step;
            }
            _saveTimer -= Time.unscaledDeltaTime;
            if (_saveTimer <= 0) { _saveTimer = autosaveSeconds; Save(); }
        }

        public void Save() { if (Sim != null) SaveService.Save(SaveData.From(Sim, DateTime.UtcNow)); }

        void OnApplicationPause(bool paused)
        {
            if (paused)
            {
                if (_pausedAtUtc != default) return;
                _pausedAtUtc = DateTime.UtcNow;
                Save();
            }
            else if (_pausedAtUtc != default)
            {
                var away = (DateTime.UtcNow - _pausedAtUtc).TotalSeconds;
                _pausedAtUtc = default;
                OfferOffline(away);
            }
        }

        void OnApplicationQuit() { if (_pausedAtUtc == default) Save(); }

        public bool OpenFranchise()
        {
            if (PendingOffline != null) return false;
            var next = Sim.OpenFranchise();
            if (next == null) return false;
            SetSim(next);
            Save();
            return true;
        }

        [ContextMenu("Delete save and restart")]
        public void ResetGame()
        {
            PendingOffline = null;
            SaveService.Delete();
            SetSim(StoreSimulation.NewGame(Economy));
            Save();
        }
    }
}
