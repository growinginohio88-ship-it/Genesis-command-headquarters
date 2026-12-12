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
        /// <summary>Fired when the player comes back and offline earnings are waiting to be collected.</summary>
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
                var away = DateTime.UtcNow - DateTimeOffset.FromUnixTimeSeconds(saved.savedAtUnixSecs).UtcDateTime;
                OfferOffline(away.TotalSeconds);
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
            PendingOffline = r;
            OfflineEarningsReady?.Invoke(r);
        }

        public void CollectOffline()
        {
            if (PendingOffline == null) return;
            Sim.CollectOffline(PendingOffline);
            PendingOffline = null;
            Save();
        }

        void Update()
        {
            if (Sim == null) return;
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
            // An uncollected Welcome Back card would be lost by the save below (the save restarts the
            // away clock), so bank it first.
            if (paused) { CollectOffline(); _pausedAtUtc = DateTime.UtcNow; Save(); }
            else if (_pausedAtUtc != default) OfferOffline((DateTime.UtcNow - _pausedAtUtc).TotalSeconds);
        }

        void OnApplicationQuit() { CollectOffline(); Save(); }

        public bool OpenFranchise()
        {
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
        }
    }
}
