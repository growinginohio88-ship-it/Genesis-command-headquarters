using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    public enum QuipEvent { FirstSale, Sale, Walkout, RankUp, Buyout, Combo, EmptyShelf, Campaign, OfflineReturn, StoreOpen }

    /// <summary>
    /// Baron Engine — BaronPresence (voice half). The Baron's line pools: data, one pool per
    /// event, grand/warm/theatrical, never mean. The picker never repeats the previous line
    /// for an event back-to-back. Future titles reuse the pools verbatim — this is his voice.
    /// </summary>
    public static class BaronQuips
    {
        static readonly Dictionary<QuipEvent, string[]> Pools = new Dictionary<QuipEvent, string[]>
        {
            [QuipEvent.FirstSale] = new[]
            {
                "The first coin of an empire. Spend it wisely — or splendidly.",
                "A sale! The register sings, and so does my heart.",
                "Mark this day: the Baron's till has officially begun.",
            },
            [QuipEvent.Sale] = new[]
            {
                "Another happy subject of the realm of retail.",
                "Ka-ching, as the poets say.",
                "Sold with style. Everything here is.",
            },
            [QuipEvent.Walkout] = new[]
            {
                "They left? THEY left? …We shall win them back with shorter lines.",
                "A walkout stings, but empires are built on comebacks.",
                "Patience is a queue's currency. Let's earn more of it.",
            },
            [QuipEvent.RankUp] = new[]
            {
                "A new rank! I shall need a grander hat. Again.",
                "The town bows a little deeper today. As it should.",
                "Splendid. Simply splendid. Onward and upward!",
            },
            [QuipEvent.Buyout] = new[]
            {
                "Another storefront flies my colours. The high street learns.",
                "Bought, branded, Baron'd. Next!",
                "Competition? I prefer to call them future branches.",
            },
            [QuipEvent.Combo] = new[]
            {
                "A combo! The line moves like a parade.",
                "Swift hands, full baskets. This is the way.",
                "Did you see that? Poetry at the till.",
            },
            [QuipEvent.EmptyShelf] = new[]
            {
                "An empty shelf is a promise unkept. Restock, Baron-style.",
                "Bare boards! A customer might faint. Restock at once.",
                "Full shelves, full hearts. You know the remedy.",
            },
            [QuipEvent.Campaign] = new[]
            {
                "The word is out! Let them come and admire us.",
                "Advertising: shouting, but with better tailoring.",
                "Trumpets, please. The campaign begins.",
            },
            [QuipEvent.OfflineReturn] = new[]
            {
                "While you were away, the empire held. It always does.",
                "Welcome back. The till missed you. I missed you more.",
                "Your store kept the faith in your absence. Splendid staff.",
            },
            [QuipEvent.StoreOpen] = new[]
            {
                "Open! Throw wide the doors of destiny.",
                "The Baron's store is OPEN. Try to contain yourselves.",
                "Lights, shelves, action!",
            },
        };

        public static int PoolSize(QuipEvent e) => Pools.TryGetValue(e, out var p) ? p.Length : 0;

        public sealed class Picker
        {
            readonly IRandom _rng;
            readonly Dictionary<QuipEvent, int> _last = new Dictionary<QuipEvent, int>();
            public Picker(IRandom rng) { _rng = rng ?? new SystemRandom(); }
            public string Next(QuipEvent e)
            {
                if (!Pools.TryGetValue(e, out var pool) || pool.Length == 0) return null;
                if (pool.Length == 1) return pool[0];
                int idx;
                do { idx = (int)(_rng.Next() * pool.Length); if (idx >= pool.Length) idx = pool.Length - 1; }
                while (_last.TryGetValue(e, out var prev) && idx == prev);
                _last[e] = idx;
                return pool[idx];
            }
        }
    }
}
