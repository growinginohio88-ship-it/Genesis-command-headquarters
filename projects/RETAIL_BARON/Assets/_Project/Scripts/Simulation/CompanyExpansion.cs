using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    [Serializable]
    public sealed class AcquisitionAuction
    {
        public string rivalId;
        public double highBid, playerEscrow;
        public float secondsLeft, nextBid;
        public bool playerLeading, settled, won;
        internal AcquisitionAuction Copy() => (AcquisitionAuction)MemberwiseClone();
    }

    [Serializable]
    public sealed class ProductPrice
    {
        public string productId;
        public float multiplier;
    }

    [Serializable]
    public sealed class TillPlacement
    {
        public int x, z, rotation;
    }

    public sealed partial class StoreSimulation
    {
        public readonly List<ProductPrice> ProductPrices = new List<ProductPrice>();
        public readonly List<AcquisitionAuction> Auctions = new List<AcquisitionAuction>();
        public readonly List<int> ClaimedMilestones = new List<int>();
        public string CompanyGrowthTitle = "Shopkeeper";
        public string BaronOutfit = "Auto";
        public readonly List<TillPlacement> ExtraTills = new List<TillPlacement>();
        public int TillCount => 1 + ExtraTills.Count;
        public const double AdditionalTillCost = 250;
        public Vec2 TillPosition(int index) => index <= 0 || index > ExtraTills.Count ? CheckoutPos
            : LayoutGrid.FootprintCentre(ExtraTills[index - 1].x, ExtraTills[index - 1].z, ExtraTills[index - 1].rotation);
        public int TillRotation(int index) => index <= 0 || index > ExtraTills.Count ? CheckoutRot : ExtraTills[index - 1].rotation;
        public Vec2 TillFront(int index)
        {
            if (index > 0 && index <= ExtraTills.Count)
            {
                var till = ExtraTills[index - 1];
                var blocked = BlockedGrid();
                foreach (var cell in LayoutGrid.StandCells(till.x, till.z, till.rotation))
                    if (Layout.Grid.InFloor(cell.Item1, cell.Item2) && !blocked[cell.Item1, cell.Item2])
                        return new Vec2(LayoutGrid.CentreX(cell.Item1), LayoutGrid.CentreZ(cell.Item2));
            }
            var p = TillPosition(index);
            switch (TillRotation(index) % 4)
            {
                case 1: return new Vec2(p.x + 1.1f, p.z);
                case 2: return new Vec2(p.x, p.z - 1.1f);
                case 3: return new Vec2(p.x - 1.1f, p.z);
                default: return new Vec2(p.x, p.z + 1.1f);
            }
        }

        public bool TryArrangeTill(int index, int x, int z, int rotation, out string reason)
        {
            reason = null;
            if (index <= 0 || index > ExtraTills.Count) { reason = "Choose an extra till."; return false; }
            var till = ExtraTills[index - 1];
            ExtraTills.RemoveAt(index - 1);
            var primary = LayoutGrid.Footprint(CheckoutGridX, CheckoutGridZ, CheckoutRot).ToList();
            if (LayoutGrid.Footprint(x, z, rotation).Any(primary.Contains)) reason = "That overlaps the first till.";
            else reason = CheckoutPlacementReason(x, z, rotation, false);
            ExtraTills.Insert(index - 1, till);
            if (reason != null) return false;
            _blockedDirty = true;
            bool sound = ValidateLayout() == null;
            var (ox, oz, oldRot) = (till.x, till.z, till.rotation);
            till.x = x; till.z = z; till.rotation = ((rotation % 4) + 4) % 4;
            _blockedDirty = true;
            if (sound && (reason = ValidateLayout()) != null) // e.g. set down right in front of the first till
            {
                till.x = ox; till.z = oz; till.rotation = oldRot; _blockedDirty = true;
                return false;
            }
            for (int i = 0; i < CashierJobs.Count; i++) ReleaseWork(StaffRole.Cashier, i);
            _blockedDirty = true; OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Put a saved extra till back exactly where it stood. A shelf
        /// placed later may sit in its queue band — Build allows that, so a
        /// reload must too. If the ground itself is taken it moves to the first
        /// legal spot; if there is none, its price is refunded.</summary>
        internal void RestoreTill(TillPlacement saved)
        {
            int rot = ((saved.rotation % 4) + 4) % 4;
            var cells = LayoutGrid.Footprint(saved.x, saved.z, rot).ToList();
            var taken = OccupiedCells();
            foreach (var c in LayoutGrid.Footprint(CheckoutGridX, CheckoutGridZ, CheckoutRot)) taken.Add(c);
            if (cells.All(c => Layout.Grid.InFloor(c.Item1, c.Item2) && !taken.Contains(c)))
            {
                ExtraTills.Add(new TillPlacement { x = saved.x, z = saved.z, rotation = rot });
                _blockedDirty = true;
                return;
            }
            ExtraTills.Add(new TillPlacement { x = -999, z = -999 });
            foreach (var (x, z) in Layout.Grid.FloorCells())
                if (TryArrangeTill(ExtraTills.Count, x, z, 0, out _)) return;
            ExtraTills.RemoveAt(ExtraTills.Count - 1);
            Cash = RoundMoney(Cash + AdditionalTillCost);
        }

        public bool TryBuyTill(out string reason)
        {
            reason = "Extra tills unlock at Rank 2.";
            if (Tier < 2) return false;
            if (TillCount >= E.Upgrade(UpgradeId.Cashier).max) { reason = "Every cashier can already have a till."; return false; }
            if (Cash < AdditionalTillCost) { reason = "Not enough cash for another till."; return false; }
            ExtraTills.Add(new TillPlacement { x = -999, z = -999 });
            int index = ExtraTills.Count;
            foreach (var (x, z) in Layout.Grid.FloorCells())
                if (TryArrangeTill(index, x, z, 0, out reason))
                {
                    double before = Cash; Cash = RoundMoney(Cash - AdditionalTillCost);
                    WarnIfBreach(before, AdditionalTillCost); return true;
                }
            ExtraTills.RemoveAt(index - 1);
            reason = "No room for another till. Move shelves or expand the store first.";
            return false;
        }
        public float ProductPriceMultiplier(ProductDef product)
        {
            var price = ProductPrices.Find(x => x.productId == product.id);
            float mult = price != null ? price.multiplier : DeptPriceMult[DeptIndexOfProduct(product)];
            // RB-2.8 (#14 #19): a sale sticker is part of the real till price, so
            // demand and the gouging check see it too — a promotion is a visible
            // price cut, never a hidden demand lever.
            int promo = product != null ? Sandbox.PromoFor(product.id) : 0;
            return promo > 0 ? mult * (1f - promo / 100f) : mult;
        }

        public bool SetProductPrice(ProductDef product, float multiplier)
        {
            if (product == null || !E.products.Contains(product) || float.IsNaN(multiplier) || float.IsInfinity(multiplier)) return false;
            float value = Math.Max(E.priceMinMult, Math.Min(E.priceMaxMult, (float)Math.Round(multiplier / E.priceStep) * E.priceStep));
            var old = ProductPrices.Find(x => x.productId == product.id);
            if (old == null) ProductPrices.Add(new ProductPrice { productId = product.id, multiplier = value });
            else old.multiplier = value;
            InvalidateDerived();
            return true;
        }

        public void ResetProductPrice(ProductDef product)
        {
            if (product != null && ProductPrices.RemoveAll(x => x.productId == product.id) > 0) InvalidateDerived();
        }

        public int OnDutyCount(StaffRole role) => Staff.Count(x => x.Role == role && !x.offDuty);
        public bool ManagerOnDuty => HasManager && MemberOf(StaffRole.Manager, 0)?.offDuty != true;
        public bool IsOnDuty(StaffRole role, int index) => MemberOf(role, index)?.offDuty != true;

        public bool SetStaffDuty(StaffMember member, bool onDuty)
        {
            SyncStaff();
            if (member == null || !Staff.Contains(member)) return false;
            int index = Staff.Where(x => x.Role == member.Role).ToList().IndexOf(member);
            ReleaseWork(member.Role, index);
            member.offDuty = !onDuty;
            return true;
        }

        void ReleaseWork(StaffRole role, int index)
        {
            if (role == StaffRole.Cashier && index >= 0 && index < CashierJobs.Count)
            {
                var job = CashierJobs[index];
                if (job.Customer != null) { job.Customer.Phase = CustomerPhase.Queued; job.Customer.TillIndex = 0; }
                job.Customer = null; job.T = 0;
            }
            if (role == StaffRole.Stocker && index >= 0 && index < Stockers.Count)
            {
                var worker = Stockers[index];
                if (worker.Shelf != null) worker.Shelf.Claimed = false;
                worker.Shelf = null; worker.CarryingBox = false;
                worker.Route.Clear(); worker.Phase = StockerPhase.Idle;
            }
            if (role == StaffRole.Janitor && index >= 0 && index < Janitors.Count)
            {
                var janitor = Janitors[index];
                janitor.Target = null; janitor.Route.Clear(); janitor.Phase = JanitorPhase.Idle;
            }
        }

        public bool DismissStaff(StaffMember member)
        {
            SyncStaff();
            if (member == null || !Staff.Contains(member)) return false;
            int index = Staff.Where(x => x.Role == member.Role).ToList().IndexOf(member);
            ReleaseWork(member.Role, index);
            switch (member.Role)
            {
                case StaffRole.Cashier:
                    Upg[UpgradeId.Cashier]--;
                    if (index < CashierJobs.Count) CashierJobs.RemoveAt(index);
                    break;
                case StaffRole.Stocker:
                    Upg[UpgradeId.Stocker]--;
                    Stockers.RemoveAt(index);
                    for (int i = 0; i < Stockers.Count; i++) Stockers[i].Index = i;
                    break;
                case StaffRole.Manager: HasManager = false; break;
                case StaffRole.Guard: GuardCount--; if (GuardCount == 0) HasGuardPost = false; break;
                case StaffRole.Janitor:
                    JanitorCount--;
                    if (index >= 0 && index < Janitors.Count) Janitors.RemoveAt(index);
                    for (int i = 0; i < Janitors.Count; i++) Janitors[i].Index = i;
                    break;
            }
            Staff.Remove(member);
            SyncStaff();
            return true;
        }

        public AcquisitionAuction AuctionFor(RivalDef rival) => rival == null ? null : Auctions.LastOrDefault(x => x.rivalId == rival.id && !x.settled);
        public double NextAuctionBid(RivalDef rival)
        {
            var auction = AuctionFor(rival);
            return auction == null ? BuyoutCost(rival) : RoundMoney(auction.highBid + Math.Max(25, Math.Ceiling(auction.highBid * .05)));
        }

        public bool BidForRival(RivalDef rival, double expectedPrice)
        {
            if (rival == null || !E.rivals.Contains(rival) || Owns(rival) || !RivalUnlocked(rival)) return false;
            double bid = NextAuctionBid(rival);
            if (bid != expectedPrice || bid <= 0 || double.IsInfinity(bid) || double.IsNaN(bid)) return false;
            var auction = AuctionFor(rival);
            double escrow = auction?.playerEscrow ?? 0;
            double extra = RoundMoney(bid - escrow);
            if (AutoSpendableCash < extra) return false;
            Cash = RoundMoney(Cash - extra);
            if (auction == null)
            {
                auction = new AcquisitionAuction { rivalId = rival.id, secondsLeft = 60, nextBid = 15 };
                Auctions.Add(auction);
            }
            auction.playerEscrow = bid; auction.highBid = bid; auction.playerLeading = true;
            // A bid in the final ten seconds gives the opponent time to answer.
            auction.secondsLeft = Math.Max(10, auction.secondsLeft);
            return true;
        }

        internal void TickAuctions(float seconds)
        {
            if (seconds <= 0 || float.IsNaN(seconds) || float.IsInfinity(seconds)) return;
            foreach (var auction in Auctions)
            {
                if (auction.settled) continue;
                var rival = E.rivals.Find(x => x.id == auction.rivalId);
                if (rival == null) continue;
                auction.secondsLeft -= seconds; auction.nextBid -= seconds;
                double ceiling = BuyoutCost(rival) * 1.30;
                if (auction.secondsLeft > 10 && auction.nextBid <= 0 && auction.playerLeading && auction.highBid < ceiling)
                {
                    auction.highBid = RoundMoney(Math.Min(ceiling, auction.highBid + Math.Max(25, Math.Ceiling(auction.highBid * .05))));
                    auction.playerLeading = false; auction.nextBid = 15;
                }
                if (auction.secondsLeft > 0) continue;
                auction.settled = true;
                auction.won = auction.playerLeading && !Owns(rival);
                if (auction.won)
                {
                    Operations.RecordAcquisition(auction.playerEscrow);
                    OwnedRivals[rival.id] = RivalLevel(rival);
                    OnBuyout?.Invoke(rival);
                }
                else Cash = RoundMoney(Cash + auction.playerEscrow);
                auction.playerEscrow = 0;
            }
        }

        public void ClaimGrowthMilestones(Company company)
        {
            if (company == null || IsBranch) return;
            var growth = company.Growth(this);
            int[] thresholds = { 2, 3, 6 };
            int[] rewards = { 250, 750, 2500 };
            string[] titles = { "Local Chain", "Regional Baron", "Retail Empire" };
            for (int i = 0; i < thresholds.Length; i++)
                if (growth.openStores >= thresholds[i] && !ClaimedMilestones.Contains(i))
                {
                    ClaimedMilestones.Add(i); Cash = RoundMoney(Cash + rewards[i]);
                    CompanyGrowthTitle = titles[i];
                }
            if (growth.fullLineStores > 0 && !ClaimedMilestones.Contains(3))
            { ClaimedMilestones.Add(3); Cash = RoundMoney(Cash + 1000); }
        }

        public bool SetBaronOutfit(string outfit)
        {
            if (outfit != "Auto" && outfit != "Classic" && outfit != "Shopkeeper" && outfit != "Ceremonial" && outfit != "Winter") return false;
            BaronOutfit = outfit;
            return true;
        }
    }

    public sealed class MarketStanding
    {
        public string Name;
        public double Value;
        public bool Player;
    }

    public static class RegionalMarket
    {
        public static List<MarketStanding> Standings(StoreSimulation flagship, Company company)
        {
            var result = new List<MarketStanding>();
            result.Add(new MarketStanding { Name = string.IsNullOrWhiteSpace(flagship.StoreName) ? "Your company" : flagship.StoreName,
                Player = true, Value = StoreSimulation.RoundMoney(flagship.Cash + company.InventoryCost(flagship)
                    + flagship.Auctions.Where(a => !a.settled).Sum(a => a.playerEscrow)
                    + flagship.E.rivals.Where(flagship.Owns).Sum(r => (double)flagship.BuyoutCost(r))) });
            foreach (var rival in flagship.E.rivals)
                if (!flagship.Owns(rival)) result.Add(new MarketStanding { Name = rival.name,
                    Value = StoreSimulation.RoundMoney(flagship.BuyoutCost(rival) + flagship.RivalIncomePerMin(rival) * 60) });
            return result.OrderByDescending(x => x.Value).ThenBy(x => x.Name, StringComparer.Ordinal).ToList();
        }
    }
}
