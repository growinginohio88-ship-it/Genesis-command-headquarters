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
        public float autosaveSeconds = 15f;

        public StoreSimulation Sim { get; private set; }
        public StoreSimulation Flagship { get; private set; }
        public bool VisitingBranch => Sim != Flagship;
        /// <summary>RB-U03: the one company — the flagship (Sim) plus its branch stores.
        /// Rebuilt on load/reset; survives franchising, because the company is what franchises.</summary>
        public Company Company { get; private set; } = new Company();
        /// <summary>Build mode (Baron Engine — BuildTray): the sim pauses while the player builds.</summary>
        public bool BuildPaused;
        /// <summary>RB-2.8.1: true while the title screen is up. The sim does not
        /// trade (or autosave) behind the title; the one PLAY tap clears it.
        /// GameHud syncs this from title visibility every frame.</summary>
        public bool TitleGate;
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
            BootProgress.Reset(); // RB-2.8 (#16): real loading checkpoints
            Economy = economyAsset != null ? economyAsset.economy : EconomyDefaults.Create();
            BootProgress.Stage(0.25f, "Stocking the catalog…");
            CatalogExpansion.Apply(Economy);
            // Belt-and-braces for assets serialized before the Visual Pass fields existed
            // (VisualPassSetup fills the shipped asset; this only prevents null crashes).
            if (Economy.rep == null) Economy.rep = new RepConfig();
            if (Economy.decor == null) Economy.decor = new System.Collections.Generic.List<DecorDef>();
            if (Economy.rankBonuses == null) Economy.rankBonuses = new System.Collections.Generic.List<RankBonusDef>();
            if (Economy.campaigns == null) Economy.campaigns = new System.Collections.Generic.List<CampaignDef>();
            var saved = SaveService.Load();
            if (saved != null)
            {
                SetSim(saved.Restore(Economy));
                BootProgress.Stage(0.55f, "Restoring your store…");
                // RB-2.8 (#14 #25/#26): the offline cap is the player's own
                // choice, and today's objectives roll over at load.
                Economy.maxOfflineMins = Flagship.Sandbox.OfflineCapHours * 60f;
                Flagship.EnsureDailyObjectives(DateTime.Now.ToString("yyyy-MM-dd"));
                Company = Company.Restore(Sim, saved.branches);
                long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                if (saved.savedAtUnixSecs > 0 && saved.savedAtUnixSecs <= now)
                    OfferOffline(now - saved.savedAtUnixSecs);
            }
            else
            {
                // A brand-new game starts in Layout mode: shelves in the tray, doors closed,
                // until the player lays out their own store and opens it.
                var fresh = StoreSimulation.NewGame(Economy);
                fresh.BeginPlacement();
                SetSim(fresh);
                BootProgress.Stage(0.55f, "Preparing your first store…");
                Economy.maxOfflineMins = fresh.Sandbox.OfflineCapHours * 60f; // RB-2.8: the cap choice applies to new games too
                fresh.EnsureDailyObjectives(DateTime.Now.ToString("yyyy-MM-dd"));
            }
        }

        void SetSim(StoreSimulation s, bool branchVisit = false)
        {
            if (!branchVisit) Flagship = s;
            Sim = s;
            SimChanged?.Invoke(s);
        }

        public bool VisitBranch(StoreSimulation branch)
        {
            if (PendingOffline != null || BuildPaused || (branch != Flagship && !Company.OwnsBranch(branch))) return false;
            Company.PublishActive(Flagship, Sim);
            Company.RefreshActive(Flagship, branch);
            SetSim(branch, true);
            Save();
            return true;
        }

        void OfferOffline(double secondsAway)
        {
            Company.PublishActive(Flagship, Sim);
            var r = Flagship.ComputeOffline(secondsAway);
            if (r.Total <= 0 && r.Expenses.Total <= 0 && !r.NoCashier && (Company == null || !Company.AnyBranchTrading)) return;
            if (r.Seconds <= 60) return;
            // Bank before showing the receipt: autosave, force-close or new gameplay cannot lose
            // or recalculate this trip against a changed inventory. The flagship settles
            // first, then every branch against the updated shared cash — one receipt, one save.
            Flagship.CollectOffline(r);
            if (Company != null) Company.SettleOffline(Flagship, r);
            Company.RefreshActive(Flagship, Sim);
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
            if (Sim == null || _pausedAtUtc != default || PendingOffline != null || BuildPaused || TitleGate) return;
            float dt = Mathf.Min(Time.deltaTime, 0.1f) * timeScale;
            Company.PublishActive(Flagship, Sim);
            // Sub-step large frames so fast-forwarding stays accurate. Branches trade in
            // the same sub-steps, after the flagship, against the shared company state.
            while (dt > 0)
            {
                float step = Mathf.Min(dt, 0.05f);
                Flagship.Tick(step);
                if (Company != null) Company.Tick(Flagship, step);
                dt -= step;
            }
            Company.RefreshActive(Flagship, Sim);
            _saveTimer -= Time.unscaledDeltaTime;
            if (_saveTimer <= 0) { _saveTimer = autosaveSeconds; Save(); }
        }

        public void Save()
        {
            if (Sim == null) return;
            Flagship.EnsureDailyObjectives(DateTime.Now.ToString("yyyy-MM-dd")); // RB-2.8: midnight rollover rides the autosave
            Company.PublishActive(Flagship, Sim);
            var d = SaveData.From(Flagship, DateTime.UtcNow);
            if (Company != null) d.branches = Company.Snapshot(Flagship, DateTime.UtcNow);
            SaveService.Save(d);
        }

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
            Company.PublishActive(Flagship, Sim);
            var old = Flagship;
            var next = Flagship.OpenFranchise();
            if (next == null) return false;
            // RB-U03: the company franchises with the player — branches persist through
            // prestige (the ledger, warehouse and supplier choice already carry inside
            // StoreSimulation.OpenFranchise). With branches trading, the company's cash
            // is preserved too, plus the usual franchise bonus.
            if (Company != null && Company.BranchCount > 0)
                next.Cash = StoreSimulation.RoundMoney(old.Cash + Economy.franchise.cashBonus);
            SetSim(next);
            Save();
            return true;
        }

        [ContextMenu("Delete save and restart")]
        public void ResetGame()
        {
            PendingOffline = null;
            Company = new Company();
            SaveService.Delete();
            var fresh = StoreSimulation.NewGame(Economy);
            fresh.BeginPlacement();
            Economy.maxOfflineMins = fresh.Sandbox.OfflineCapHours * 60f; // the old game's cap must not outlive it
            SetSim(fresh);
            Save();
        }
    }
}
