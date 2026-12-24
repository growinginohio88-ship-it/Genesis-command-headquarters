using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// Everything needed to restore a game. Flat fields and arrays only, so Unity's JsonUtility
    /// (and Cloud Save) can write it without extra packages. Bump Version when the shape changes.
    /// </summary>
    [Serializable]
    public class SaveData
    {
        // Older saves (version 1..CurrentVersion) are loaded, never discarded. When the shape changes, bump this
        // and add a step to Restore that fills the new fields from defaults for older versions.
        public const int CurrentVersion = 5;

        public int version = CurrentVersion;
        public long savedAtUnixSecs;
        public double cash;
        public float rep;
        public int served;
        public double earned;
        public int tier = 1;
        public int goalIdx;
        public int franchises;
        public float rushNext;
        public float refillThreshold = 0.5f;
        public double playSecs;
        public int walkouts, soldouts, rushes;
        public int[] upgrades = new int[5];   // indexed by UpgradeId
        public int[] shelfStocks = new int[0]; // one per built shelf, in slot order
        public string[] ownedRivalIds = new string[0];
        public int[] ownedRivalLevels = new int[0];
        // v2 additions (WO2-3 FTUE + per-department pricing). Missing in v1 saves: Restore migrates.
        public int ftueStep;
        public bool cashierCoachShown;
        public float[] deptPrices = new float[0]; // per department, 1 = list price
        // v3 additions (player layout, decor, rank, camera coach). Missing in v1/v2 saves:
        // Restore migrates to the classic default layout, store open, bonuses treated as paid.
        public bool storeOpen = true;
        public int highestRankBonused = 1;
        public bool cameraCoachShown;
        public int[] shelfGridX = new int[0];   // per shelf, in creation order
        public int[] shelfGridZ = new int[0];
        public int[] shelfRot = new int[0];
        public bool[] shelfPlaced = new bool[0];
        public string[] ownedDecorIds = new string[0];
        public int[] ownedDecorCounts = new int[0];
        public string[] placedDecorIds = new string[0];
        public int checkoutX = -999, checkoutZ = -999, checkoutRot; // v3 addendum: placeable checkout (default when -999)
        public int[] shelfSlotIdx = new int[0];  // v3 addendum: which slot each shelf is (tray choice-by-type)
        public string storeName = "";            // v3 addendum: the player's own store name
        public string[] campaignIds = new string[0];
        public float[] campaignLeft = new float[0];
        public int[] placedDecorX = new int[0];
        public int[] placedDecorZ = new int[0];
        // Prototype 2.1 addendum: per-shelf fixture kind + assigned product, the setup
        // flag, and a marker so Restore uses the fixture path only for 2.1-written saves.
        public int[] shelfFixtures = new int[0];
        public int[] shelfProducts = new int[0];
        public bool setupDone = true;
        public bool proto21;
        // v4 additions (RB-U04 finance, RB-U03 company). Missing in v1–v3 saves: Restore
        // migrates — a pre-U04 game starts with an empty ledger, an empty warehouse, the
        // Standard supplier, standard-cost shelf bases and no branches. Cash, tier, shelves,
        // upgrades and rivals are untouched; no historic finance data is fabricated.
        public OperatingLedger operations;
        public bool compareSuppliers;
        // RB-W1 addendum (schema stays v4): store cleanliness. Additive-with-sentinel —
        // JsonUtility leaves a field missing from an older v4 (or pre-W1) save at this
        // -1 default, and Restore maps any negative/NaN value to a tidy 80 rather than
        // a filthy 0, so old saves never wake up in a dirty store.
        public float cleanliness = -1f;
        // RB-W2 addendum (schema stays v4): warehouse tier. Additive-with-sentinel —
        // JsonUtility leaves a field missing from a pre-W2 v4 save at this 0 default,
        // and WarehouseState.Restore maps 0 to Tier 3 (capacity 96, the flat capacity
        // those saves were written with) so no existing player loses storage space.
        public int warehouseLevel;
        // RB-W3 addendum (schema stays v4): the staff roster, wage bands and manager.
        // Additive-with-defaults, the W1/W2 pattern — a pre-W3 v4 save has no staff
        // fields: JsonUtility leaves staffMembers empty (Restore then rebuilds a
        // default roster sized to the hired counts via SyncStaff), the band fields
        // at their Fair (1) initializers, and hasManager false. Nobody's pay policy
        // or headcount changes under them; experienced staff simply start their
        // records at base quality in an old save, as a new hire would.
        public StaffMember[] staffMembers = new StaffMember[0];
        public int cashierBand = (int)WageBand.Fair;
        public int stockerBand = (int)WageBand.Fair;
        public int managerBand = (int)WageBand.Fair;
        public bool hasManager;
        // RB-W4 addendum (schema stays v4): security guards — headcount, pay band
        // and the placed post. Additive-with-defaults, the W1/W2/W3 pattern: a
        // pre-W4 v4 save has none of these fields, so JsonUtility leaves them at
        // 0 / Fair / no post and the store simply has no guards, exactly as it
        // played before W4. The roster itself rides staffMembers (role 3).
        public int guardBand = (int)WageBand.Fair;
        public int guardCount;
        public int guardGridX, guardGridZ;
        public bool hasGuardPost;
        public WarehouseLot[] warehouseLots = new WarehouseLot[0];
        public double[] shelfStockCosts = new double[0];
        public SaveData[] branches; // branch store snapshots (their cash/ledger/warehouse fields are blanked: the root owns them)
        public WarehouseLot[] pendingReturns = new WarehouseLot[0];
        public TillPlacement[] extraTills = new TillPlacement[0];
        public AcquisitionAuction[] auctions = new AcquisitionAuction[0];
        public ProductPrice[] productPrices = new ProductPrice[0];
        public int[] claimedMilestones = new int[0];
        public string companyGrowthTitle = "Shopkeeper", baronOutfit = "Auto";
        // RB-2.8 addendum (schema stays v5, the W1–W4 additive pattern): the
        // sandbox variables and daily objectives. Absent in every pre-2.8 save:
        // JsonUtility leaves both null and Restore keeps the sim's defaults,
        // which are the classic behaviour of every variable — proven by the
        // Sandbox28Tests migration test (a v5 save JSON with no sandbox fields
        // restores byte-identical play: sign 1.0x, carts, standard day, gear 0).
        public SandboxSettings sandbox;
        public DailyObjectivesState dailyObjectives;
        // RB-2.8.1 addendum (schema stays v5, the additive-with-sentinel
        // pattern): the cash register's ownership. -1 = field absent (every
        // pre-2.8.1 save — the register was pre-placed and free, so Restore
        // grandfathers it as owned + placed at the saved checkout spot);
        // 0 = not bought yet (blank canvas), 1 = bought, still in the tray,
        // 2 = placed on the floor.
        public int registerState = -1;
        // RB-2.8.2 Phase 3 addendum (schema stays v5, additive-with-defaults):
        // janitors, floor messes, demand counters and milestone claims.
        // Absent in every earlier save: JsonUtility leaves them at these
        // defaults — no janitor, no messes, basic lot/sign (Sandbox tiers
        // already default 0) — exactly the store that save was playing.
        public int janitorBand = (int)WageBand.Fair;
        public int janitorCount;
        public Mess[] messes = new Mess[0];
        public int messesCleaned, carsParked, carsTurnedAway, walkInsArrived, vipServed, deliveriesArrived;
        public int milestonesClaimedMask;
        // RB-2.8.2 Phase 4 addendum (schema stays v5, additive-with-defaults):
        // buildable lighting fixtures. Absent in every earlier save:
        // JsonUtility leaves this empty — no lights, LightingLevel recomputes
        // to the neutral 50, exactly the store that save was playing.
        public LightFixture[] lights = new LightFixture[0];

        public static SaveData From(StoreSimulation s, DateTime nowUtc)
        {
            s.SyncStaff(); // RB-W3: the roster is sized to the hired counts before it is written
            var d = new SaveData
            {
                savedAtUnixSecs = new DateTimeOffset(nowUtc).ToUnixTimeSeconds(),
                cash = s.Cash, rep = s.Rep, served = s.Served, earned = s.Earned,
                tier = s.Tier, goalIdx = s.GoalIdx, franchises = s.Franchises,
                rushNext = s.RushNext, refillThreshold = s.RefillThreshold,
                playSecs = s.Stats.PlaySecs, walkouts = s.Stats.Walkouts, soldouts = s.Stats.Soldouts, rushes = s.Stats.Rushes,
                ftueStep = s.FtueStep, cashierCoachShown = s.CashierCoachShown,
                deptPrices = (float[])s.DeptPriceMult.Clone(),
                storeOpen = s.StoreOpen, highestRankBonused = s.HighestRankBonused,
                checkoutX = s.CheckoutGridX, checkoutZ = s.CheckoutGridZ, checkoutRot = s.CheckoutRot,
                registerState = !s.HasRegister ? 0 : (s.RegisterPlaced ? 2 : 1),
                storeName = s.StoreName,
                cameraCoachShown = s.CameraCoachShown,
                setupDone = s.SetupDone,
                proto21 = true,
                operations = s.Operations.Copy(),
                compareSuppliers = s.CompareSuppliers,
                cleanliness = s.Cleanliness,
                warehouseLevel = s.Warehouse.Level,
                warehouseLots = s.Warehouse.Snapshot(),
                cashierBand = (int)s.CashierBand, stockerBand = (int)s.StockerBand, managerBand = (int)s.ManagerBand,
                hasManager = s.HasManager,
                guardBand = (int)s.GuardBand, guardCount = s.GuardCount,
                guardGridX = s.GuardGridX, guardGridZ = s.GuardGridZ, hasGuardPost = s.HasGuardPost,
                janitorBand = (int)s.JanitorBand, janitorCount = s.JanitorCount,
                messesCleaned = s.MessesCleaned, carsParked = s.CarsParked,
                carsTurnedAway = s.CarsTurnedAway, walkInsArrived = s.WalkInsArrived,
                vipServed = s.VipServed, deliveriesArrived = s.DeliveriesArrived,
                milestonesClaimedMask = s.MilestonesClaimedMask,
            };
            d.staffMembers = new StaffMember[s.Staff.Count];
            for (int i = 0; i < s.Staff.Count; i++) d.staffMembers[i] = s.Staff[i].Copy();
            d.shelfStockCosts = new double[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++) d.shelfStockCosts[i] = s.Shelves[i].StockCost;
            d.shelfFixtures = new int[s.Shelves.Count];
            d.shelfProducts = new int[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++)
            {
                d.shelfFixtures[i] = (int)s.Shelves[i].Fixture;
                d.shelfProducts[i] = s.Shelves[i].ProductIdx;
            }
            d.shelfSlotIdx = new int[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++) d.shelfSlotIdx[i] = s.Shelves[i].SlotIndex;
            d.campaignIds = new string[s.ActiveCampaigns.Count]; d.campaignLeft = new float[s.ActiveCampaigns.Count];
            for (int i = 0; i < s.ActiveCampaigns.Count; i++) { d.campaignIds[i] = s.ActiveCampaigns[i].def.id; d.campaignLeft[i] = s.ActiveCampaigns[i].remaining; }
            d.shelfGridX = new int[s.Shelves.Count]; d.shelfGridZ = new int[s.Shelves.Count];
            d.shelfRot = new int[s.Shelves.Count]; d.shelfPlaced = new bool[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++)
            {
                d.shelfGridX[i] = s.Shelves[i].GridX; d.shelfGridZ[i] = s.Shelves[i].GridZ;
                d.shelfRot[i] = s.Shelves[i].Rot; d.shelfPlaced[i] = s.Shelves[i].Placed;
            }
            var did = new List<string>(); var dcnt = new List<int>();
            foreach (var kv in s.OwnedDecor) { did.Add(kv.Key); dcnt.Add(kv.Value); }
            d.ownedDecorIds = did.ToArray(); d.ownedDecorCounts = dcnt.ToArray();
            d.placedDecorIds = new string[s.PlacedDecor.Count];
            d.placedDecorX = new int[s.PlacedDecor.Count]; d.placedDecorZ = new int[s.PlacedDecor.Count];
            for (int i = 0; i < s.PlacedDecor.Count; i++)
            {
                d.placedDecorIds[i] = s.PlacedDecor[i].DecorId;
                d.placedDecorX[i] = s.PlacedDecor[i].GridX; d.placedDecorZ[i] = s.PlacedDecor[i].GridZ;
            }
            var ids = (UpgradeId[])Enum.GetValues(typeof(UpgradeId));
            d.upgrades = new int[ids.Length];
            for (int i = 0; i < ids.Length; i++) d.upgrades[i] = s.Upg[ids[i]];
            d.shelfStocks = new int[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++) d.shelfStocks[i] = s.Shelves[i].Stock;
            // Customers are transient. Snapshot their unpaid goods without changing the
            // running store, so reload cannot erase inventory or duplicate a paid sale.
            var pending = new List<WarehouseLot>();
            foreach (var customer in s.Customers)
                foreach (var item in customer.Loot)
                    pending.Add(new WarehouseLot { productId = item.productId, units = 1,
                        cost = item.cost, recovered = true });
            d.pendingReturns = pending.ToArray();
            d.extraTills = s.ExtraTills.ConvertAll(t => new TillPlacement { x = t.x, z = t.z, rotation = t.rotation }).ToArray();
            d.auctions = s.Auctions.ConvertAll(x => x.Copy()).ToArray();
            d.productPrices = s.ProductPrices.ConvertAll(x => new ProductPrice { productId = x.productId, multiplier = x.multiplier }).ToArray();
            d.claimedMilestones = s.ClaimedMilestones.ToArray();
            d.companyGrowthTitle = s.CompanyGrowthTitle;
            d.baronOutfit = s.BaronOutfit;
            d.sandbox = s.Sandbox.Copy();
            d.dailyObjectives = s.DailyObjectives.Copy();
            d.messes = s.Messes.ConvertAll(m => new Mess { id = m.id, kind = m.kind, x = m.x, z = m.z, grime = m.grime, seed = m.seed }).ToArray();
            d.lights = s.Lights.ConvertAll(l => new LightFixture { id = l.id, kind = l.kind, anchor = l.anchor, placed = l.placed }).ToArray();
            var rid = new List<string>(); var rlv = new List<int>();
            foreach (var kv in s.OwnedRivals) { rid.Add(kv.Key); rlv.Add(kv.Value); }
            d.ownedRivalIds = rid.ToArray(); d.ownedRivalLevels = rlv.ToArray();
            return d;
        }

        public StoreSimulation Restore(Economy e, IRandom rng = null)
        {
            var savedUpgrades = upgrades ?? new int[0];
            var savedStocks = shelfStocks ?? new int[0];
            var savedIds = ownedRivalIds ?? new string[0];
            var savedLevels = ownedRivalLevels ?? new int[0];
            var s = new StoreSimulation(e, rng)
            {
                Cash = double.IsNaN(cash) || double.IsInfinity(cash) ? e.startingCash : Math.Max(0, cash),
                Rep = float.IsNaN(rep) ? e.startingRep : Math.Max(0, Math.Min(100, rep)),
                Served = Math.Max(0, served), Earned = double.IsNaN(earned) || double.IsInfinity(earned) ? 0 : Math.Max(0, earned),
                Tier = Math.Max(1, Math.Min(e.tiers.Count, tier)),
                GoalIdx = Math.Max(0, Math.Min(e.goals.Count, goalIdx)),
                Franchises = Math.Max(0, franchises), RushNext = rushNext > 0 && !float.IsInfinity(rushNext) ? rushNext : e.rush.firstDelay,
                RefillThreshold = float.IsNaN(refillThreshold) ? e.stockerThreshold : Math.Max(0, Math.Min(1, refillThreshold)),
            };
            // RB-W1: cleanliness restores clamped; a missing/pre-W1 value (-1) starts tidy at 80.
            s.Cleanliness = float.IsNaN(cleanliness) || cleanliness < 0 ? 80f : Math.Max(0, Math.Min(100, cleanliness));
            s.Stats.PlaySecs = double.IsNaN(playSecs) || double.IsInfinity(playSecs) ? 0 : Math.Max(0, playSecs);
            s.Stats.Walkouts = Math.Max(0, walkouts); s.Stats.Soldouts = Math.Max(0, soldouts); s.Stats.Rushes = Math.Max(0, rushes);

            // RB-2.8: sandbox restore — sanitized, so a malformed or hand-edited
            // save can never produce an out-of-range variable.
            if (sandbox != null)
            {
                var sb = sandbox.Copy();
                sb.SignStyle = Math.Max(0, Math.Min(SandboxSettings.SignStyleCount - 1, sb.SignStyle));
                sb.SignSize = Math.Max(1, Math.Min(3, sb.SignSize));
                sb.SignColor = Math.Max(0, Math.Min(SandboxSettings.SignColorCount - 1, sb.SignColor));
                sb.WallColor = Math.Max(0, Math.Min(7, sb.WallColor)); sb.FloorColor = Math.Max(0, Math.Min(7, sb.FloorColor));
                sb.RoofColor = Math.Max(0, Math.Min(7, sb.RoofColor)); sb.TrimColor = Math.Max(0, Math.Min(7, sb.TrimColor));
                sb.UniformColor = Math.Max(0, Math.Min(SandboxSettings.UniformColorCount - 1, sb.UniformColor));
                sb.MusicChoice = Math.Max(-1, Math.Min(3, sb.MusicChoice));
                sb.DayLength = Math.Max(0, Math.Min(2, sb.DayLength));
                sb.CarryAid = Math.Max(0, Math.Min(2, sb.CarryAid));
                sb.OfflineCapIdx = Math.Max(0, Math.Min(2, sb.OfflineCapIdx));
                sb.CarryGear = Math.Max(0, Math.Min(CarryGear.MaxGear, sb.CarryGear));
                sb.FloorTiles = Math.Max(0, Math.Min(StoreSimulation.MaxFloorTiles, sb.FloorTiles));
                // RB-2.8.2 Phase 2: parcels + exterior tier hooks (absent in
                // older saves = 0 = the store exactly as it was).
                sb.SectionsMask = ExpansionSections.SanitizeMask(sb.SectionsMask);
                sb.ParkingTier = Math.Max(0, Math.Min(ExteriorHooks.MaxParkingTier, sb.ParkingTier));
                sb.SignTier = Math.Max(0, Math.Min(4, sb.SignTier));
                sb.LightingLevel = Math.Max(0, Math.Min(100, sb.LightingLevel));
                sb.Promos.RemoveAll(p => p == null || string.IsNullOrEmpty(p.productId) || Array.IndexOf(SandboxSettings.PromoPercents, p.percent) < 0);
                sb.EnsureDeptArrays(e.departments.Count);
                s.Sandbox = sb;
                s.RefreshGridFloor(); // floor tiles change the effective floor
            }
            if (dailyObjectives != null && dailyObjectives.Objectives != null)
            {
                var dy = dailyObjectives.Copy();
                dy.Objectives.RemoveAll(o => o == null || o.kind < 0 || o.kind > 4 || o.target <= 0 || double.IsNaN(o.target) || double.IsInfinity(o.target));
                s.DailyObjectives = dy;
            }
            // The placement grid must match the restored tier BEFORE any shelf is rebuilt:
            // the constructor leaves the floor at tier 1 size, which would invalidate the
            // saved layout of any larger store (GPT G03 found the same defect on their line).
            s.RefreshGridFloor(); // RB-2.8.2: base square + owned parcels

            var ids = (UpgradeId[])Enum.GetValues(typeof(UpgradeId));
            for (int i = 0; i < ids.Length && i < savedUpgrades.Length; i++)
                s.Upg[ids[i]] = Math.Max(0, Math.Min(e.Upgrade(ids[i]).max, savedUpgrades[i]));

            var slotIdx = shelfSlotIdx ?? new int[0];
            if (proto21 && shelfFixtures != null)
            {
                // Prototype 2.1 saves: shelves are fixtures + assigned products. A shelf
                // whose saved slot still matches (slot-bought) is rebuilt exactly; the
                // rest go through the fixture path.
                int n = Math.Min(shelfFixtures.Length, s.MaxShelvesNow);
                for (int i = 0; i < n; i++)
                {
                    var kind = (FixtureKind)shelfFixtures[i];
                    int pIdx = shelfProducts != null && i < shelfProducts.Length ? shelfProducts[i] : -1;
                    // Old row-7 slot shelves stored frozen goods as OpenShelf (and
                    // the third slot stored apples). Preserve those goods when the
                    // new Frozen Foods row gives them their proper fixture kinds.
                    if (version < 5 && pIdx >= 0 && pIdx < e.products.Count && e.products[pIdx].fixtures != FixtureKind.None
                        && (e.products[pIdx].fixtures & kind) == 0)
                    {
                        var allowed = e.products[pIdx].fixtures;
                        var compatible = e.fixtures.Find(f => (allowed & f.kind) != 0);
                        if (compatible != null) kind = compatible.kind;
                    }
                    int slot = i < slotIdx.Length && slotIdx[i] >= 0 && slotIdx[i] < e.shelfSlots.Count ? slotIdx[i] : -1;
                    int stock = i < savedStocks.Length ? savedStocks[i] : 0;
                    if (slot >= 0 && pIdx >= 0 && e.shelfSlots[slot].productIdx == pIdx
                        && StoreSimulation.FixtureOfRow(e.shelfSlots[slot].row) == kind)
                    {
                        var sh = s.CreateShelf(slot, 0);
                        if (s.Sandbox.FixtureStyleFor(s.DeptIndexOfShelf(sh)) == 1) sh.MaxStock += StoreSimulation.PremiumShelfBonus;
                        sh.Stock = Math.Max(0, Math.Min(sh.MaxStock, stock));
                    }
                    else if (kind != FixtureKind.None && kind != FixtureKind.CashRegister)
                    {
                        // RB-2.8.1: a saved Freezer converts to a Fridge Case
                        // inside CreateFixtureShelf (goods/stock preserved);
                        // a register is never a shelf, so that kind is skipped.
                        var sh = s.CreateFixtureShelf(kind);
                        if (pIdx >= 0) { string r; s.AssignProduct(sh, pIdx, out r); }
                        sh.Stock = Math.Max(0, Math.Min(sh.MaxStock, stock));
                    }
                    else if (slot >= 0)
                    {
                        s.CreateShelf(slot, stock);
                    }
                }
                s.SetupDone = setupDone;
            }
            else
            {
                int n = Math.Max(2, Math.Min(savedStocks.Length, s.MaxShelvesNow));
                for (int i = 0; i < n; i++)
                {
                    int slot = i < slotIdx.Length && slotIdx[i] >= 0 && slotIdx[i] < e.shelfSlots.Count ? slotIdx[i] : i;
                    s.CreateShelf(slot, i < savedStocks.Length ? savedStocks[i] : (int?)null);
                }
            }

            // RB-U04: shelf cost bases. A v4 save carries the actual invoice values; an older
            // (or damaged) save re-bases at standard unit cost — an estimate, never a guess
            // presented as history.
            var savedCosts = shelfStockCosts ?? new double[0];
            for (int i = 0; i < s.Shelves.Count; i++)
            {
                var sh = s.Shelves[i];
                sh.StockCost = i < savedCosts.Length && savedCosts[i] >= 0 && !double.IsNaN(savedCosts[i]) && !double.IsInfinity(savedCosts[i])
                    ? StoreSimulation.RoundMoney(savedCosts[i])
                    : (sh.Product != null ? StoreSimulation.RoundMoney(sh.Stock * sh.Product.unitCost) : 0);
                if (sh.Stock == 0) sh.StockCost = 0;
            }

            // Stockers are agents in the world: rebuild them through the same path as hiring.
            int stockers = s.Upg[UpgradeId.Stocker];
            s.Upg[UpgradeId.Stocker] = 0;
            for (int i = 0; i < stockers; i++) { s.Upg[UpgradeId.Stocker]++; s.RebuildStocker(); }

            // RB-W3: staff roster, wage bands and manager (additive v4 — a pre-W3 save
            // carries none of it and restores the defaults: Fair bands, no manager, and
            // a fresh roster at base quality sized to the hired counts). Saved values
            // are sanitized like every other field: quality/morale clamped to their
            // ranges, XP never negative, bands pinned to the three real bands.
            s.CashierBand = (WageBand)Math.Max(0, Math.Min(2, cashierBand));
            s.StockerBand = (WageBand)Math.Max(0, Math.Min(2, stockerBand));
            s.ManagerBand = (WageBand)Math.Max(0, Math.Min(2, managerBand));
            s.HasManager = hasManager;
            // RB-W4: guards (additive v4 — a pre-W4 save restores the defaults:
            // Fair band, no guards, no post). The post is validated against the
            // restored layout below via GuardPlacementReason; an illegal post in
            // a damaged save falls back to the entrance post rather than
            // deleting the guards.
            s.GuardBand = (WageBand)Math.Max(0, Math.Min(2, guardBand));
            // RB-W5: the clamp is the rank-aware cap (Tier is restored above):
            // a Rank 8 save's third guard survives the round trip.
            s.GuardCount = Math.Max(0, Math.Min(s.MaxGuardsNow, guardCount));
            // Phase 3: janitors + demand state (additive defaults above).
            s.JanitorBand = (WageBand)Math.Max(0, Math.Min(2, janitorBand));
            s.JanitorCount = Math.Max(0, Math.Min(s.MaxJanitors, janitorCount));
            for (int i = 0; i < s.JanitorCount; i++) s.AddJanitorAgent();
            s.MessesCleaned = Math.Max(0, messesCleaned);
            s.CarsParked = Math.Max(0, carsParked);
            s.CarsTurnedAway = Math.Max(0, carsTurnedAway);
            s.WalkInsArrived = Math.Max(0, walkInsArrived);
            s.VipServed = Math.Max(0, vipServed);
            s.DeliveriesArrived = Math.Max(0, deliveriesArrived);
            s.MilestonesClaimedMask = milestonesClaimedMask & ((1 << Phase3Milestones.Defs.Length) - 1);
            // Phase 4: lighting fixtures (additive; absent = unlit neutral).
            // Footprint is already restored above, so anchors judge truly.
            s.RestoreLights(lights);
            if (messes != null)
                foreach (var m in messes)
                {
                    if (m == null || s.Messes.Count >= StoreSimulation.MaxMesses) continue;
                    if (float.IsNaN(m.x) || float.IsNaN(m.z) || float.IsInfinity(m.x) || float.IsInfinity(m.z)) continue;
                    s.Messes.Add(new Mess
                    {
                        id = Math.Max(0, m.id),
                        kind = Math.Max(0, Math.Min(3, m.kind)),
                        x = m.x, z = m.z,
                        grime = float.IsNaN(m.grime) ? 3f : Math.Max(0.1f, Math.Min(10f, m.grime)),
                        seed = float.IsNaN(m.seed) ? 0f : m.seed,
                    });
                }
            s.GuardGridX = guardGridX; s.GuardGridZ = guardGridZ; s.HasGuardPost = hasGuardPost && s.GuardCount > 0;
            if (staffMembers != null)
                foreach (var m in staffMembers)
                {
                    if (m == null || m.role < 0 || m.role > 4) continue;
                    s.Staff.Add(new StaffMember
                    {
                        role = m.role,
                        name = m.name,
                        offDuty = m.offDuty,
                        speed = float.IsNaN(m.speed) ? StoreSimulation.StaffBaseQuality : Math.Max(0, Math.Min(100, m.speed)),
                        skill = float.IsNaN(m.skill) ? StoreSimulation.StaffBaseQuality : Math.Max(0, Math.Min(100, m.skill)),
                        xp = float.IsNaN(m.xp) || float.IsInfinity(m.xp) ? 0 : Math.Max(0, m.xp),
                        morale = float.IsNaN(m.morale) ? StoreSimulation.StaffStartMorale : Math.Max(0, Math.Min(100, m.morale)),
                    });
                }
            s.SyncStaff();

            for (int i = 0; i < savedIds.Length && i < savedLevels.Length; i++)
                if (savedIds[i] != null && savedLevels[i] > 0 && e.rivals.Exists(r => r.id == savedIds[i]))
                    s.OwnedRivals[savedIds[i]] = Math.Max(1, Math.Min(e.rivalMaxLevel, savedLevels[i]));

            // v4: finance (RB-U04). Older saves have no ledger fields at all and migrate to
            // an empty ledger, an empty warehouse and the Standard supplier. A branch
            // snapshot carries operations = null: it keeps the fresh ledger it was built
            // with, and Company.Attach immediately points it at the flagship's books.
            if (version >= 4)
            {
                if (operations != null) s.Operations = operations.Copy();
                if (version < 5 && operations != null)
                {
                    // Old shift costs mixed inventory purchases with consumption.
                    // Keep all lifetime money and debt; begin clean trend buckets.
                    s.Operations.Periods = new OperatingLedger.PeriodBucket[0];
                    s.Operations.PeriodHours = 0;
                    s.Operations.PeriodBaseRevenue = StoreSimulation.RoundMoney(s.Operations.Sales + s.Operations.TownIncome);
                    s.Operations.PeriodBaseCosts = StoreSimulation.RoundMoney(s.Operations.CostOfGoodsSold + s.Operations.StockLoss + s.Operations.AccruedExpenses);
                }
                s.CompareSuppliers = compareSuppliers;
                s.Warehouse = WarehouseState.Restore(e, warehouseLots, warehouseLevel);
            }
            if (pendingReturns != null)
                foreach (var item in pendingReturns)
                    if (item != null && item.units > 0 && item.units <= 100000 && e.products.Exists(p => p.id == item.productId))
                        s.Warehouse.ReturnOwned(item.productId, item.units, item.cost);

            // v2: FTUE progress and department prices. A v1 save has no FTUE fields: an existing
            // player (any goal done or anyone served) must never be tutorialized, per WO2-3.
            if (version >= 2)
            {
                s.FtueStep = Math.Max(0, Math.Min(FtueTracker.DoneStep, ftueStep));
                s.CashierCoachShown = cashierCoachShown;
            }
            else if (goalIdx > 0 || served > 0)
            {
                s.FtueStep = FtueTracker.DoneStep;
                s.CashierCoachShown = true;
            }
            var savedPrices = deptPrices ?? new float[0];
            for (int i = 0; i < s.DeptPriceMult.Length && i < savedPrices.Length; i++)
                if (savedPrices[i] > 0 && !float.IsNaN(savedPrices[i])) s.SetDeptPrice(i, savedPrices[i]);
            if (version < 5 && savedPrices.Length > 0)
            {
                int frozen = e.departments.FindIndex(d => d.name == "Frozen Foods");
                if (frozen >= 0 && savedPrices[0] > 0 && !float.IsNaN(savedPrices[0])) s.SetDeptPrice(frozen, savedPrices[0]);
            }

            // v3: layout, decor, rank. Older saves keep the classic default layout CreateShelf
            // already applied, with the store open and rank bonuses treated as already paid.
            if (version >= 3)
            {
                var gx = shelfGridX ?? new int[0]; var gz = shelfGridZ ?? new int[0];
                var gr = shelfRot ?? new int[0]; var gp = shelfPlaced ?? new bool[0];
                for (int i = 0; i < s.Shelves.Count && i < gx.Length && i < gz.Length; i++)
                {
                    var sh = s.Shelves[i];
                    sh.GridX = gx[i]; sh.GridZ = gz[i];
                    sh.Rot = i < gr.Length ? Math.Max(0, Math.Min(3, gr[i])) : 0;
                    sh.Placed = i < gp.Length ? gp[i] : true;
                    sh.Position = LayoutGrid.FootprintCentre(sh.GridX, sh.GridZ, sh.Rot);
                }
                if (checkoutX > -999)
                {
                    s.CheckoutGridX = checkoutX; s.CheckoutGridZ = checkoutZ;
                    s.CheckoutRot = Math.Max(0, Math.Min(3, checkoutRot));
                }
                // RB-2.8.1: register ownership. Absent (-1) grandfathers the
                // pre-2.8.1 free register as owned + placed; a blank-canvas
                // save restores exactly the state it was written in.
                if (registerState == 0) { s.HasRegister = false; s.RegisterPlaced = false; }
                else if (registerState == 1) { s.HasRegister = true; s.RegisterPlaced = false; }
                else { s.HasRegister = true; s.RegisterPlaced = true; }
                s.SyncCheckout();
                s.StoreName = storeName ?? "";
                var cids = campaignIds ?? new string[0]; var cleft = campaignLeft ?? new float[0];
                for (int i = 0; i < cids.Length && i < cleft.Length; i++)
                {
                    var def = s.CampaignDefOf(cids[i]);
                    if (def != null && cleft[i] > 0) s.ActiveCampaigns.Add((def, cleft[i]));
                }
                s.StoreOpen = storeOpen;
                // The current tier proves every earlier reward was passed, even in older or damaged saves.
                s.HighestRankBonused = Math.Max(s.Tier, Math.Min(e.tiers.Count, highestRankBonused));
                s.CameraCoachShown = cameraCoachShown;
                var od = ownedDecorIds ?? new string[0]; var oc = ownedDecorCounts ?? new int[0];
                for (int i = 0; i < od.Length && i < oc.Length; i++)
                    if (od[i] != null && oc[i] > 0 && e.decor.Exists(x => x.id == od[i])) s.OwnedDecor[od[i]] = oc[i];
                var pd = placedDecorIds ?? new string[0]; var px = placedDecorX ?? new int[0]; var pz = placedDecorZ ?? new int[0];
                for (int i = 0; i < pd.Length && i < px.Length && i < pz.Length; i++)
                {
                    var def = e.decor.Find(x => x.id == pd[i]);
                    if (def == null || s.OwnedDecorCount(pd[i]) <= s.PlacedDecorCount(pd[i])) continue;
                    // Use the same ownership, wall, overlap and reachability checks as Build.
                    // Invalid pieces remain owned in the tray; never silently destroy a purchase.
                    // A wall piece saved before its wall moved out follows the wall.
                    var piece = new PlacedDecor { DecorId = pd[i], GridX = px[i], GridZ = pz[i], Wall = def.wall };
                    if (!s.TryPlaceDecor(piece, out _)) s.RestoreDecor(piece);
                }
            }
            else
            {
                s.StoreOpen = true;
                s.HighestRankBonused = Math.Max(1, s.Tier);
                s.CameraCoachShown = goalIdx > 0 || served > 0;
            }
            // RB-2.8.1: a store with no placed register cannot be trading —
            // close it rather than restore shoppers with nowhere to pay.
            // (Pre-2.8.1 saves grandfather a placed register above, so this
            // only bites hand-edited or mid-setup saves.)
            if (!s.RegisterPlaced) s.StoreOpen = false;
            if (extraTills != null)
                foreach (var till in extraTills)
                {
                    if (till == null || s.TillCount >= e.Upgrade(UpgradeId.Cashier).max) continue;
                    s.RestoreTill(till);
                }
            s.ClearStockroomGround();
            s.ValidateGuardPost(); // RB-W4: with the full layout restored, the guard post can be judged
            if (productPrices != null)
                foreach (var price in productPrices)
                    if (price != null) s.SetProductPrice(e.products.Find(p => p.id == price.productId), price.multiplier);
            if (auctions != null)
                foreach (var auction in auctions)
                    if (auction != null && e.rivals.Exists(r => r.id == auction.rivalId)
                        && !double.IsNaN(auction.highBid) && !double.IsInfinity(auction.highBid) && auction.highBid >= 0 && auction.highBid <= 1e12
                        && !double.IsNaN(auction.playerEscrow) && !double.IsInfinity(auction.playerEscrow) && auction.playerEscrow >= 0 && auction.playerEscrow <= auction.highBid
                        && !float.IsNaN(auction.secondsLeft) && !float.IsInfinity(auction.secondsLeft)
                        && (auction.settled || (auction.secondsLeft > 0 && auction.secondsLeft <= 60))
                        && !s.Auctions.Exists(a => a.rivalId == auction.rivalId && !a.settled))
                        s.Auctions.Add(auction.Copy());
            if (claimedMilestones != null)
                foreach (int id in claimedMilestones) if (id >= 0 && id <= 3 && !s.ClaimedMilestones.Contains(id)) s.ClaimedMilestones.Add(id);
            s.CompanyGrowthTitle = string.IsNullOrWhiteSpace(companyGrowthTitle) ? "Shopkeeper" : companyGrowthTitle;
            s.SetBaronOutfit(baronOutfit);
            return s;
        }
    }
}
