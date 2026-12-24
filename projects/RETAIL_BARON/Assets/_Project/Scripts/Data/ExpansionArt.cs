using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Data
{
    // One original atlas: two three-view outfits, three floor designs, two product
    // icons and a Frozen Foods medallion. Cell coordinates are top-to-bottom.
    public static class ExpansionArt
    {
        static Texture2D _atlas;
        static readonly Dictionary<string, Sprite> Sprites = new Dictionary<string, Sprite>();
        static readonly Dictionary<int, Texture2D> Floors = new Dictionary<int, Texture2D>();
        static Texture2D Atlas => _atlas != null ? _atlas : (_atlas = Resources.Load<Texture2D>("Expansion/FeatureAtlas"));
        public static Sprite Cell(int column, int row, Sprite original = null)
        {
            var atlas = Atlas;
            if (atlas == null) return null;
            string key = column + ":" + row + ":" + (original != null ? original.GetInstanceID() : 0);
            if (Sprites.TryGetValue(key, out var found)) return found;
            int size = atlas.width / 3;
            var rect = new Rect(column * size, atlas.height - (row + 1) * size, size, size);
            var pivot = original != null ? original.pivot / original.rect.size : new Vector2(.5f, .5f);
            float ppu = original != null ? original.pixelsPerUnit * size / original.rect.width : 100f;
            found = Sprite.Create(atlas, rect, pivot, ppu);
            found.name = "Expansion_" + column + "_" + row;
            Sprites[key] = found;
            return found;
        }
        public static Texture2D Floor(int rank)
        {
            if (rank < 6 || rank > 8 || Atlas == null) return null;
            if (Floors.TryGetValue(rank, out var found)) return found;
            int size = Atlas.width / 3;
            found = new Texture2D(size, size, TextureFormat.RGBA32, true);
            found.SetPixels(Atlas.GetPixels((rank - 6) * size, Atlas.height - 3 * size, size, size));
            found.wrapMode = TextureWrapMode.Mirror;
            found.Apply(true, true);
            found.name = "Baron_Floor_Rank_" + rank;
            Floors[rank] = found;
            return found;
        }
        public static Sprite Product(string id) => id == "frozenpizza" ? Cell(0, 3) : id == "frozenberries" ? Cell(1, 3) : null;
    }
}
